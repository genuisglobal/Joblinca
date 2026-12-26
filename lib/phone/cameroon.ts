/**
 * Find Cameroon phone numbers in job text.
 *
 * National numbers have 9 digits: mobiles start with 6, landlines with 222,
 * 233, 242 or 243. We return nothing rather than guess, because a wrong number
 * on a job sends applicants to a stranger.
 */
const SEP = '[\\s.\\-]{0,2}';
/** Not in the middle of a longer number. */
const NOT_AFTER_DIGIT = '(?<!\\d)';
const NOT_BEFORE_DIGIT = '(?!\\d)';
const NATIONAL = `(?:6(?:${SEP}\\d){8}|2${SEP}(?:2${SEP}2|3${SEP}3|4${SEP}[23])(?:${SEP}\\d){6})`;

/** +237, 00237 or 237 in front: certain. */
const WITH_COUNTRY_CODE = `${NOT_AFTER_DIGIT}(?:\\+|00)?${SEP}\\(?237\\)?${SEP}(${NATIONAL})${NOT_BEFORE_DIGIT}`;
/** No country code: must not follow another digit group, "+" or "(" as in "+33 6 12 34 56 78". */
const WITHOUT_COUNTRY_CODE = `(?<![\\d+][\\s.\\-()]{0,3})(${NATIONAL})${NOT_BEFORE_DIGIT}`;

function toCameroonE164(national: string): string {
  return `+237${national.replace(/\D/g, '')}`;
}

/** Amounts such as "650 000 000 FCFA" have the same shape as a mobile number. */
function looksLikeAmount(national: string): boolean {
  return /^\d{3}000/.test(national.replace(/\D/g, ''));
}

export function findCameroonPhone(text: string): string | null {
  const withCode = new RegExp(WITH_COUNTRY_CODE).exec(text);
  if (withCode) return toCameroonE164(withCode[1]);

  for (const match of text.matchAll(new RegExp(WITHOUT_COUNTRY_CODE, 'g'))) {
    if (!looksLikeAmount(match[1])) return toCameroonE164(match[1]);
  }
  return null;
}

export function findWhatsAppNumber(text: string): string | null {
  for (const match of text.matchAll(/whatsapp[^\d+(]{0,20}([+\d(][\d\s.\-()]{7,24})/gi)) {
    const phone = findCameroonPhone(match[1]);
    if (phone) return phone;
  }

  const link = /(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?phone=)\+?(\d{9,15})(?!\d)/i.exec(text);
  if (!link) return null;
  // Links carry the full international number, so other countries are valid.
  return findCameroonPhone(link[1]) ?? (link[1].length >= 10 && !link[1].startsWith('237') ? `+${link[1]}` : null);
}
