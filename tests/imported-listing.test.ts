import assert from 'node:assert/strict';
import { classifyImportedListing, importedListingClosesAt } from '../lib/jobs/imported-listing';
import { buildJobPostingJsonLd } from '../lib/seo/job-posting-jsonld';
import { serializeJsonLd } from '../lib/seo/json-ld';

const track = (title: string | null) => {
  const type = classifyImportedListing(title);
  return type.job_type === 'internship' ? type.internship_track : type.job_type;
};

for (const title of [
  'STAGIAIRE COMMUNITY MANAGER',
  '02 Stagiaires Analyste d’affaires – The Best Group (TBG), Douala',
  'Comptable fiscaliste – stage professionnel',
  'Banking and Finance Internship at Citi Bank Cameroon',
  'UN WOMEN job Vacancies Cameroon – INTERN – ICT Support',
  'Mécanicien(ne) stagiaire (stage pré-emploi) – entreprise industrielle, Douala',
]) {
  assert.equal(track(title), 'professional', title);
}

for (const title of ['Stagiaires académiques en Marketing', 'des STAGIAIRES ACADÉMIQUES OU DE PERFECTIONNEMENT']) {
  assert.equal(track(title), 'education', title);
}

for (const title of [
  null,
  'Auditeur interne senior',
  'International Sales Manager',
  'Internal Audit Specialist',
  'Internship Coordinator',
  'Responsable des stages',
  'Investment Associate, early-stage startups',
  'MANAGER COMMERCIAL, COMMERCIAL SENIOR, COMMERCIAL JUNIOR ET STAGIAIRE',
  'Recrutement de 36 Stagiaires Professionnels et 05 Commerciaux',
  'Commercial(e) – Ringo Connect (stage possible, à distance ou hybride)',
]) {
  assert.equal(track(title), 'job', String(title));
}

// Imported internships stay open to everyone who could apply before.
assert.deepEqual(classifyImportedListing('Stagiaires académiques').eligible_roles, ['job_seeker', 'talent']);

const now = new Date('2026-12-26T00:00:00.000Z');
assert.equal(importedListingClosesAt('2027-01-05T00:00:00.000Z', now), '2027-01-05T00:00:00.000Z');
assert.equal(importedListingClosesAt(null, now), '2027-02-09T00:00:00.000Z');

const posting = buildJobPostingJsonLd(
  {
    id: '1',
    title: 'R&D <b>Lead</b> </script>',
    description: 'Text',
    created_at: now.toISOString(),
    job_type: 'internship',
  },
  { appUrl: 'https://joblinca.com' }
);
assert.deepEqual(posting.employmentType, ['INTERN']);
const inline = serializeJsonLd(posting);
assert.ok(!inline.includes('<'), 'inline structured data must not contain a raw <');
assert.deepEqual(JSON.parse(inline), JSON.parse(JSON.stringify(posting)));

console.log('imported-listing tests passed');
