-- ============================================================================
-- Existing imported listings: label internships and set missing closing dates.
--
-- 1. Internships were saved as plain jobs, so the internship tabs were empty.
--    Same title rules as lib/jobs/imported-listing.ts.
-- 2. Listings published by hand had no closing date. They get the usual 45 days
--    from the day they were added; older ones close now.
--
-- Employers' own posts are not touched. One transaction. Safe to re-run.
-- ============================================================================

begin;

with titles as (
  select id, translate(lower(normalize(title, NFC)), 'àâäçéèêëîïôöùûüÿ', 'aaaceeeeiioouuuy') as t
  from public.jobs
  where origin_type = 'admin_import' and job_type = 'job'
)
update public.jobs j
set job_type = 'internship',
    internship_track = (case
      when t ~ '\y(academi(que|c)s?|scolaires?|fin d.etudes?)\y' then 'education'
      else 'professional'
    end)::public.internship_track_enum,
    eligible_roles = array['job_seeker', 'talent']::public.role_enum[]
from titles
where titles.id = j.id
  and t ~ '\y(stages?|stagiaires?|internships?|interns?)\y'
  and t !~ '\y(early|late|growth|seed)[- ]stage\y|\ystage (manager|hand|designer)\y'
  and t !~ '\y(coordinat\w*|superviseur|responsable|encadreur|maitre|gestionnaire|charge)\S* (de|des|du) (stages?|stagiaires?)\y'
  and t !~ '\y(interns?|internships?) (program(me)? )?(coordinator|manager|supervisor|officer)\y'
  and t !~ '\ystage possible\y|\yet stagiaires?\y|\ystagiaires?\y.* et \d+ ';

update public.jobs
set closes_at = created_at + interval '45 days'
where origin_type = 'admin_import'
  and closes_at is null
  and lifecycle_status = 'live';

commit;

select
  count(*) filter (where job_type = 'internship' and internship_track = 'professional') as professional_internships,
  count(*) filter (where job_type = 'internship' and internship_track = 'education') as academic_internships,
  count(*) filter (where closes_at is null) as imported_without_closing_date,
  count(*) as live_imported_jobs
from public.jobs
where origin_type = 'admin_import' and lifecycle_status = 'live';
