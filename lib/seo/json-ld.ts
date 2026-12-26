/**
 * Serialises structured data for an inline <script type="application/ld+json">.
 * `<` is written as its JSON escape so listing text is always read as data.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
