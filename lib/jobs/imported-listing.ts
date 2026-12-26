import type {
  InternshipTrack,
  OpportunityApplicantRole,
  OpportunityJobType,
} from '@/lib/opportunities';

/** Imported listings with no stated deadline close after this many days. */
export const IMPORTED_JOB_TTL_DAYS = 45;

const DAY_MS = 86_400_000;

// Titles are compared lower-cased and without accents.
// supabase/migrations/20261226000100_listing_types_and_expiry.sql applies the
// same rules to existing rows; keep the two in step.
const INTERNSHIP = /\b(stages?|stagiaires?|internships?|interns?)\b/;
const NOT_AN_INTERNSHIP = [
  // "stage" as an English word
  /\b(early|late|growth|seed)[- ]stage\b|\bstage (manager|hand|designer)\b/,
  // Jobs that manage interns
  /\b(coordinat\w*|superviseur|responsable|encadreur|maitre|gestionnaire|charge)\S* (de|des|du) (stages?|stagiaires?)\b/,
  /\b(interns?|internships?) (program(me)? )?(coordinator|manager|supervisor|officer)\b/,
  // Listings that mix interns with regular jobs, or only mention a stage
  /\bstage possible\b|\bet stagiaires?\b|\bstagiaires?\b.* et \d+ /,
];
const ACADEMIC = /\b(academi(que|c)s?|scolaires?|fin d.etudes?)\b/;

export interface ListingType {
  job_type: OpportunityJobType;
  internship_track: InternshipTrack;
  eligible_roles: OpportunityApplicantRole[];
}

export function classifyImportedListing(title: string | null | undefined): ListingType {
  const text = (title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (!INTERNSHIP.test(text) || NOT_AN_INTERNSHIP.some((rule) => rule.test(text))) {
    return { job_type: 'job', internship_track: 'unspecified', eligible_roles: ['job_seeker'] };
  }

  return {
    job_type: 'internship',
    internship_track: ACADEMIC.test(text) ? 'education' : 'professional',
    // Both roles, so nobody who could apply before loses access.
    eligible_roles: ['job_seeker', 'talent'],
  };
}

export function importedListingClosesAt(
  statedDeadline: string | null | undefined,
  now: Date = new Date()
): string {
  return statedDeadline || new Date(now.getTime() + IMPORTED_JOB_TTL_DAYS * DAY_MS).toISOString();
}
