-- ============================================================================
-- Protect public.profiles, and lock the admin functions.
--
-- After this script:
--   * visitors read nothing from profiles
--   * people read and edit only their own profile
--   * recruiters also read the profiles of people who applied to their jobs
--   * active admins read and edit every profile
--   * role and admin rights cannot be changed by the person themselves
--   * grant_admin_access() and similar functions cannot be called from a browser
--
-- Replaces the profiles part of 20260825000100_rls_gap_fixes.sql and
-- 20260827000100_protect_profile_role_escalation.sql, and works whether or not
-- those were applied. Applying 20260825000100 alone would hide applicant names
-- from recruiters.
--
-- Runs as one transaction: if anything fails, nothing changes. Safe to re-run.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Helpers. They read profiles from inside the profiles rules, so they must
--    skip those rules (row_security = off) or Postgres reports infinite
--    recursion.
-- ---------------------------------------------------------------------------
create or replace function public.is_active_admin()
returns boolean
language sql stable security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and admin_type::text in ('super', 'operations', 'content')
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and admin_type::text = 'super'
  );
$$;

-- True if this person has submitted an application to one of the caller's jobs.
create or replace function public.is_my_applicant(p_profile_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
set row_security = off
as $$
  select exists (
    select 1
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.applicant_id = p_profile_id
      and j.recruiter_id = auth.uid()
      and coalesce(a.is_draft, false) = false
  );
$$;

revoke all on function public.is_my_applicant(uuid) from public, anon;
grant execute on function public.is_my_applicant(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Rules on profiles. Production has drifted from these files, and any
--    leftover permissive rule would undo the new ones, so remove all of them.
-- ---------------------------------------------------------------------------
do $$
declare
  p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'profiles' loop
    raise notice 'Replacing profiles rule: %', p.policyname;
    execute format('drop policy %I on public.profiles', p.policyname);
  end loop;
end $$;

alter table public.profiles enable row level security;

create policy "profiles_select_own_applicant_or_admin" on public.profiles
  for select to authenticated
  using (
    auth.uid() = id
    or public.is_active_admin()
    or public.is_my_applicant(id)
  );

create policy "profiles_update_own_or_admin" on public.profiles
  for update to authenticated
  using (auth.uid() = id or public.is_active_admin())
  with check (auth.uid() = id or public.is_active_admin());

-- Only the server creates and deletes profiles. Letting people insert their own
-- would let a new account choose its own admin_type.
-- anon keeps SELECT (and sees no rows): rules on other tables, such as jobs,
-- look at profiles and would fail for visitors without it.
revoke insert, update, delete, truncate on public.profiles from public, anon;
revoke insert, delete, truncate on public.profiles from authenticated;

-- ---------------------------------------------------------------------------
-- 3. Nobody can raise their own role or admin rights. auth.role() is null in
--    the SQL editor and 'service_role' on the server; both stay allowed.
-- ---------------------------------------------------------------------------
create or replace function public.prevent_admin_escalation()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if (old.admin_type, old.admin_granted_at, old.admin_granted_by, old.role)
     is distinct from
     (new.admin_type, new.admin_granted_at, new.admin_granted_by, new.role)
     and coalesce(auth.role(), 'service_role') <> 'service_role'
     and not public.is_super_admin()
  then
    raise exception 'Only a super admin can change a role or admin rights'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_admin_type on public.profiles;
create trigger protect_admin_type
  before update on public.profiles
  for each row execute function public.prevent_admin_escalation();

-- ---------------------------------------------------------------------------
-- 4. An application's applicant now decides who can read a profile, so a
--    recruiter must not be able to swap in somebody else's id.
-- ---------------------------------------------------------------------------
create or replace function public.prevent_applicant_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (old.applicant_id is distinct from new.applicant_id or old.job_id is distinct from new.job_id)
     and coalesce(auth.role(), 'service_role') <> 'service_role'
  then
    raise exception 'The applicant and job of an application cannot be changed'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_applicant on public.applications;
create trigger protect_applicant
  before update on public.applications
  for each row execute function public.prevent_applicant_change();

-- ---------------------------------------------------------------------------
-- 5. Admin functions. They run with full rights and trust the admin id they are
--    given, and Postgres lets everyone call new functions by default. The app
--    does not call them; they stay usable from the SQL editor.
-- ---------------------------------------------------------------------------
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as signature
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'grant_admin_access', 'revoke_admin_access',
        'approve_job', 'reject_job',
        'verify_recruiter', 'reject_recruiter',
        'verify_job_seeker', 'reject_job_seeker'
      )
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    execute format('grant execute on function %s to service_role', f.signature);
  end loop;
end $$;

commit;

-- Result: profiles_protected should be true and public_can_grant_admin false.
select
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass) as profiles_protected,
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'profiles') as profiles_rules,
  coalesce((
    select bool_or(has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))
    from pg_proc where pronamespace = 'public'::regnamespace and proname = 'grant_admin_access'
  ), false) as public_can_grant_admin;
