-- Checks 20261224000100_protect_profiles.sql. For a LOCAL database only: it adds
-- made-up people. Everything is rolled back at the end.
--   psql -v ON_ERROR_STOP=1 -f tests/sql/protect-profiles.sql
\set ON_ERROR_STOP on
begin;

create temp table results (n serial, name text, ok boolean, got text) on commit drop;
grant all on results, results_n_seq to public;

-- Runs one statement as a visitor (uid null), signed-in person, or the server.
create function pg_temp.act(p_role text, p_uid uuid, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', json_build_object('role', p_role, 'sub', p_uid)::text, true);
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  perform set_config('request.jwt.claim.role', p_role, true);
  execute format('set local role %I', p_role);
  begin
    if p_sql ~* '^\s*(select|with)' then execute p_sql into v; else execute p_sql; get diagnostics v = row_count; end if;
  exception when others then v := 'ERR ' || sqlstate;
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claim.role', '', true);
  return coalesce(v, 'null');
end $$;
create function pg_temp.expect(p_name text, p_got text, p_want text) returns void language sql as
  $$ insert into results (name, ok, got) values (p_name, p_got ~ ('^(' || p_want || ')$'), p_got) $$;

-- People: 1 seeker who applied, 2 seeker with a draft only, 3 recruiter, 4 other recruiter, 5 super admin, 6 operations admin, 7 new account
insert into auth.users (id, email) select ('00000000-0000-4000-8000-00000000000' || i)::uuid, 't' || i || '@example.test' from generate_series(1, 7) i;
insert into public.profiles (id, role, full_name, phone, admin_type) values
  ('00000000-0000-4000-8000-000000000001', 'candidate', 'Seeker One', '1', null),
  ('00000000-0000-4000-8000-000000000002', 'candidate', 'Seeker Two', '2', null),
  ('00000000-0000-4000-8000-000000000003', 'recruiter', 'Recruiter', '3', null),
  ('00000000-0000-4000-8000-000000000004', 'recruiter', 'Other Recruiter', '4', null),
  ('00000000-0000-4000-8000-000000000005', 'admin', 'Super', '5', 'super'),
  ('00000000-0000-4000-8000-000000000006', 'admin', 'Ops', '6', 'operations');
insert into public.recruiters (id, company_name) values
  ('00000000-0000-4000-8000-000000000003', 'Acme'), ('00000000-0000-4000-8000-000000000004', 'Other');
insert into public.jobs (id, title, description, recruiter_id, published, approval_status, lifecycle_status) values
  ('00000000-0000-4000-9000-000000000001', 'Live', 'x', '00000000-0000-4000-8000-000000000003', true, 'approved', 'live'),
  ('00000000-0000-4000-9000-000000000002', 'Pending', 'x', '00000000-0000-4000-8000-000000000003', false, 'pending', 'live');
insert into public.applications (id, job_id, applicant_id, is_draft) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000001', false),
  ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000002', true);

\o /dev/null
\set u '00000000-0000-4000-8000-00000000000'
\set mine '''select count(*) from public.profiles where id::text like ''''00000000-0000-4000-8000-%'''''''
select pg_temp.expect('visitor reads no profiles', pg_temp.act('anon', null, :mine), '0');
select pg_temp.expect('visitor cannot edit a profile', pg_temp.act('anon', null, 'update public.profiles set phone = ''9'''), 'ERR 42501');
select pg_temp.expect('visitor cannot delete profiles', pg_temp.act('anon', null, 'delete from public.profiles where false'), 'ERR 42501');
select pg_temp.expect('visitor still sees live jobs', pg_temp.act('anon', null, 'select count(*) from public.jobs where title = ''Live'''), '1');
select pg_temp.expect('visitor cannot see pending jobs', pg_temp.act('anon', null, 'select count(*) from public.jobs where title = ''Pending'''), '0');
select pg_temp.expect('visitor still sees plans', pg_temp.act('anon', null, 'select (count(*) > 0)::text from public.pricing_plans'), 'true');
select pg_temp.expect(r || ' cannot call ' || f, pg_temp.act(r, case r when 'anon' then null else (:'u' || '1')::uuid end, 'select public.' || f), 'ERR 42501')
from unnest(array['anon', 'authenticated']) r, unnest(array[
  'grant_admin_access(''00000000-0000-4000-8000-000000000001'', ''super'', null)',
  'revoke_admin_access(''00000000-0000-4000-8000-000000000005'', null)',
  'approve_job(''00000000-0000-4000-9000-000000000002'', ''00000000-0000-4000-8000-000000000005'')',
  'verify_recruiter(''00000000-0000-4000-8000-000000000004'', ''00000000-0000-4000-8000-000000000005'', null)',
  'reject_job(''00000000-0000-4000-9000-000000000001'', ''00000000-0000-4000-8000-000000000005'', ''x'')',
  'reject_recruiter(''00000000-0000-4000-8000-000000000004'', ''00000000-0000-4000-8000-000000000005'', ''x'')',
  'verify_job_seeker(''00000000-0000-4000-8000-000000000001'', ''00000000-0000-4000-8000-000000000005'', null)',
  'reject_job_seeker(''00000000-0000-4000-8000-000000000001'', ''00000000-0000-4000-8000-000000000005'', ''x'')']) f;

select pg_temp.expect('seeker reads only own profile', pg_temp.act('authenticated', (:'u' || '1')::uuid, 'select string_agg(full_name, '','') from public.profiles'), 'Seeker One');
select pg_temp.expect('seeker edits own phone', pg_temp.act('authenticated', (:'u' || '1')::uuid, 'update public.profiles set phone = ''11'', onboarding_step = 2 where id = auth.uid()'), '1');
select pg_temp.expect('seeker cannot edit others', pg_temp.act('authenticated', (:'u' || '1')::uuid, 'update public.profiles set phone = ''9'' where id <> auth.uid()'), '0');
select pg_temp.expect('seeker cannot become admin (admin_type)', pg_temp.act('authenticated', (:'u' || '1')::uuid, 'update public.profiles set admin_type = ''super'' where id = auth.uid()'), 'ERR 42501');
select pg_temp.expect('seeker cannot become admin (role)', pg_temp.act('authenticated', (:'u' || '1')::uuid, 'update public.profiles set role = ''admin'' where id = auth.uid()'), 'ERR 42501');
select pg_temp.expect('new account cannot insert itself as admin', pg_temp.act('authenticated', (:'u' || '7')::uuid, 'insert into public.profiles (id, role, admin_type) values (auth.uid(), ''admin'', ''super'')'), 'ERR 42501');
select pg_temp.expect('seeker cannot delete profiles', pg_temp.act('authenticated', (:'u' || '1')::uuid, 'delete from public.profiles where false'), 'ERR 42501');

select pg_temp.expect('recruiter reads self + submitted applicant only', pg_temp.act('authenticated', (:'u' || '3')::uuid, 'select string_agg(full_name, '','' order by full_name) from public.profiles'), 'Recruiter,Seeker One');
select pg_temp.expect('recruiter page query returns applicant name', pg_temp.act('authenticated', (:'u' || '3')::uuid, 'select string_agg(p.full_name, '','') from public.applications a left join public.profiles p on p.id = a.applicant_id where not a.is_draft'), 'Seeker One');
select pg_temp.expect('other recruiter reads only self', pg_temp.act('authenticated', (:'u' || '4')::uuid, 'select string_agg(full_name, '','') from public.profiles'), 'Other Recruiter');
select pg_temp.expect('recruiter cannot edit an applicant', pg_temp.act('authenticated', (:'u' || '3')::uuid, 'update public.profiles set phone = ''9'' where full_name = ''Seeker One'''), '0');
select pg_temp.expect('recruiter can update an application', pg_temp.act('authenticated', (:'u' || '3')::uuid, 'update public.applications set is_pinned = true where not is_draft'), '1');
select pg_temp.expect('recruiter cannot swap the applicant', pg_temp.act('authenticated', (:'u' || '3')::uuid, 'update public.applications set applicant_id = ''00000000-0000-4000-8000-000000000004'' where not is_draft'), 'ERR 42501');
select pg_temp.expect('seeker can submit own draft', pg_temp.act('authenticated', (:'u' || '2')::uuid, 'update public.applications set is_draft = false where applicant_id = auth.uid()'), '1');

select pg_temp.expect('super admin reads everyone', pg_temp.act('authenticated', (:'u' || '5')::uuid, :mine), '6');
select pg_temp.expect('operations admin reads everyone', pg_temp.act('authenticated', (:'u' || '6')::uuid, :mine), '6');
select pg_temp.expect('operations admin cannot promote self', pg_temp.act('authenticated', (:'u' || '6')::uuid, 'update public.profiles set admin_type = ''super'' where id = auth.uid()'), 'ERR 42501');
select pg_temp.expect('super admin can change a role', pg_temp.act('authenticated', (:'u' || '5')::uuid, 'update public.profiles set role = ''recruiter'' where full_name = ''Seeker Two'''), '1');
select pg_temp.expect('server creates a profile (sign-up)', pg_temp.act('service_role', null, 'insert into public.profiles (id, role) values (''00000000-0000-4000-8000-000000000007'', ''candidate'')'), '1');
select pg_temp.expect('server can change a role', pg_temp.act('service_role', null, 'update public.profiles set role = ''recruiter'' where id = ''00000000-0000-4000-8000-000000000007'''), '1');
select pg_temp.expect('SQL editor can still grant admin', (select 'ok' from (select public.grant_admin_access('00000000-0000-4000-8000-000000000006', 'super', null)) x), 'ok');

\o
\pset format unaligned
\pset tuples_only on
select case when ok then 'ok - ' else 'NOT OK - ' end || name || case when ok then '' else ' (got ' || got || ')' end from results order by n;
select count(*) filter (where ok) || ' passed, ' || count(*) filter (where not ok) || ' failed' from results;
\if :{?report_only}
\else
do $$ begin if exists (select 1 from results where not ok) then raise exception 'profile protection checks failed'; end if; end $$;
\endif
rollback;
