/** A job must never carry the contact details of the job board it came from. */
import assert from 'node:assert/strict';
import { employerContact } from '../lib/scrapers/board-contacts';
import { BaseScraper } from '../lib/scrapers/base';
import type { ScrapedJob } from '../lib/scrapers/types';

class TestScraper extends BaseScraper {
  constructor(private jobs: ScrapedJob[] = []) {
    super('test', { earlyStop: false });
  }
  protected async scrape() {
    return this.jobs;
  }
  contacts(text: string) {
    return this.extractContacts(text);
  }
}

const NONE = { email: null, phone: null, whatsapp: null };
const cases: Array<[string, ReturnType<TestScraper['contacts']>]> = [
  // The bug: JobInCamer's own address was saved as the employer's.
  ['Contact: info@jobincamer.com', NONE],
  ['Write to INFO@JobInCamer.com.', NONE],
  ['info@mail.minajobs.net', NONE],
  ['MinaJobs https://wa.me/237654593144?text=Bonjour', NONE],
  ['WhatsApp : +237 6 54 59 31 44', NONE],
  ['Tel 682 44 70 58', NONE],
  // Keep looking for the employer after the board's own details.
  [
    'info@jobincamer.com CV: rh@orange.cm',
    { email: 'rh@orange.cm', phone: null, whatsapp: null },
  ],
  [
    'WhatsApp +237 654 593 144 / +237 677 04 67 88',
    { email: null, phone: '+237677046788', whatsapp: '+237677046788' },
  ],
  [
    'https://wa.me/237654593144 https://wa.me/237677046788',
    { email: null, phone: '+237677046788', whatsapp: '+237677046788' },
  ],
  // Similar-looking employer contacts are untouched.
  ['jobs@myemploi.cm', { email: 'jobs@myemploi.cm', phone: null, whatsapp: null }],
  ['rh@emploi.cm.example.org', { email: 'rh@emploi.cm.example.org', phone: null, whatsapp: null }],
  ['Tel 654 593 145', { email: null, phone: '+237654593145', whatsapp: null }],
];

async function main() {
  const scraper = new TestScraper();
  for (const [text, want] of cases) assert.deepEqual(scraper.contacts(text), want, text);

  assert.equal(employerContact(' rh@orange.cm '), 'rh@orange.cm');
  assert.equal(employerContact('info@jobincamer.com'), null);
  assert.equal(employerContact(''), null);

  // Contacts a collector sets directly are checked too.
  const job = {
    title: 'Chauffeur',
    contact_email: 'info@jobincamer.com',
    contact_phone: '+237654593144',
    contact_whatsapp: '+237677046788',
  } as ScrapedJob;
  const { jobs } = await new TestScraper([job]).run();
  assert.equal(jobs[0].contact_email, null);
  assert.equal(jobs[0].contact_phone, null);
  assert.equal(jobs[0].contact_whatsapp, '+237677046788');

  console.log("ok - job boards' own contacts are never saved on a job");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
