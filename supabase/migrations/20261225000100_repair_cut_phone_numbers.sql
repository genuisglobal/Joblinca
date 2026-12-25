-- ============================================================================
-- Restore the last digit of phone numbers collected from other job sites.
--
-- The collector kept 8 of the 9 digits after +237. Where the job's own text
-- still has exactly one full number that matches, use it. Anything unclear is
-- left as it is and counted in the result.
--
-- One transaction. Safe to re-run: repaired numbers no longer match.
-- ============================================================================

begin;

create function pg_temp.full_number(p_cut text, p_text text)
returns text
language sql
immutable
as $$
  select case when count(distinct n) = 1 then min(n) end
  from (
    select '+237' || regexp_replace(m[1], '\D', '', 'g') as n
    from regexp_matches(
      replace(coalesce(p_text, ''), chr(160), ' '),
      '237\)?[\s.\-]{0,2}([62](?:[\s.\-]{0,2}\d){8})(?!\d)',
      'g'
    ) as m
  ) found
  where left(n, 12) = p_cut
$$;

update public.jobs
set apply_phone = pg_temp.full_number(apply_phone, description)
where apply_phone ~ '^\+237\d{8}$'
  and pg_temp.full_number(apply_phone, description) is not null;

update public.discovered_jobs
set contact_phone = pg_temp.full_number(contact_phone, concat_ws(' | ', description_raw, description_clean))
where contact_phone ~ '^\+237\d{8}$'
  and pg_temp.full_number(contact_phone, concat_ws(' | ', description_raw, description_clean)) is not null;

commit;

-- What is left to check by hand.
select
  (select count(*) from public.jobs where apply_phone ~ '^\+237\d{8}$' and published) as live_jobs_still_cut,
  (select count(*) from public.jobs where apply_phone ~ '^\+237\d{8}$' and not coalesce(published, false)) as old_jobs_still_cut,
  (select count(*) from public.discovered_jobs where contact_phone ~ '^\+237\d{8}$') as collected_jobs_still_cut;
