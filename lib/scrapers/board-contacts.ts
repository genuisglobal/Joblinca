/**
 * Contact details that belong to the job boards we collect from.
 *
 * Boards print their own email and phone on every page. Saving those on a job
 * sends applicants to the board instead of the employer, so they are removed
 * before we look for the employer's contact.
 */
const BOARD_DOMAINS = [
  'jobincamer.com',
  'minajobs.net',
  'kamerpower.com',
  'cameroonjobs.net',
  'africarrieres.com',
  'emploi.cm',
  'workconnectjob.com',
  'kmerjobs.com',
  'reliefweb.int',
];

/** National numbers the boards publish as their own (checked 2026-12-26). */
const BOARD_PHONES = [
  '654593144', // MinaJobs
  '682447058', // KamerPower
  '650482387', // CameroonJobs
];

const domains = BOARD_DOMAINS.map((d) => d.replace(/\./g, '\\.')).join('|');
const BOARD_EMAIL = new RegExp(
  `[a-z0-9._%+\\-]+@(?:[a-z0-9\\-]+\\.)*(?:${domains})(?![a-z0-9\\-]|\\.[a-z0-9])`,
  'gi'
);

const phones = BOARD_PHONES.map((p) => p.split('').join('[\\s.\\-]{0,2}')).join('|');
const BOARD_PHONE = new RegExp(
  `(?<!\\d)(?:(?:\\+|00)?[\\s.\\-]{0,2}\\(?237\\)?[\\s.\\-]{0,2})?(?:${phones})(?!\\d)`,
  'g'
);

/** Remove board contacts from text, leaving everything else to be searched. */
export function stripBoardContacts(text: string): string {
  return text.replace(BOARD_EMAIL, ' | ').replace(BOARD_PHONE, ' | ');
}

/** The contact itself, or null when it is empty or belongs to a job board. */
export function employerContact(value: string | null | undefined): string | null {
  const contact = value?.trim();
  return contact && stripBoardContacts(contact) === contact ? contact : null;
}
