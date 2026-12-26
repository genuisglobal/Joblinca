/** Phone numbers found in scraped job text must be complete or not used at all. */
import assert from 'node:assert/strict';
import { findCameroonPhone, findWhatsAppNumber } from '../lib/phone/cameroon';

const phoneCases: Array<[string, string | null]> = [
  // The bug: the last digit was dropped after +237.
  ['To apply: +237 677 046 788', '+237677046788'],
  ['+237677046788', '+237677046788'],
  ['+237 6 77 04 67 88.', '+237677046788'],
  ['+237-677-04-67-88', '+237677046788'],
  ['(+237) 677 04 67 88', '+237677046788'],
  ['+237\u00a0677\u00a004\u00a067\u00a088', '+237677046788'],
  ['00237 677046788', '+237677046788'],
  ['Tel: 237677046788', '+237677046788'],
  ['Landline +237 222 20 94 40', '+237222209440'],
  ['Tél : 677 04 67 88 / 699 11 22 33', '+237677046788'],
  ['Contact 233 42 11 22', '+237233421122'],
  ['Call 677046788 or +237 699112233', '+237699112233'],
  // Not complete Cameroon numbers: use nothing.
  ['+237 677 046 78', null],
  ['+237 6770467889', null],
  ['Tel: +33 6 12 34 56 78', null],
  ['Budget 650 000 000 FCFA', null],
  ['Salaire 200 000 - 250 000 FCFA', null],
  ['Date 25.12.2026, ref 2026123456789', null],
  ['No phone here', null],
];
for (const [text, want] of phoneCases) assert.equal(findCameroonPhone(text), want, text);

const whatsappCases: Array<[string, string | null]> = [
  ['WhatsApp: +237 677 04 67 88', '+237677046788'],
  ['WhatsApp au 677 04 67 88', '+237677046788'],
  ['https://wa.me/237677046788', '+237677046788'],
  ['https://wa.me/33612345678', '+33612345678'],
  ['https://wa.me/23767704678', null],
  ['Join our WhatsApp group', null],
];
for (const [text, want] of whatsappCases) assert.equal(findWhatsAppNumber(text), want, text);

console.log('ok - Cameroon phone numbers are complete or left out');
