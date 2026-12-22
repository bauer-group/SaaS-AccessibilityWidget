/**
 * The panel languages (FEAT-10): every official language of the EU, plus
 * every language with at least ~8 million speakers whose script renders with
 * the standard system fonts of current browsers. de and en are in the core,
 * the others are packs (dist/i18n/<code>.json, ARCH-09). The order is the
 * order of the language switcher and of the loader's FAB labels.
 */
export const SUPPORTED_LOCALES = [
  // Original set (≥ 8M speakers, EU focus)
  'de',
  'en',
  'fr',
  'es',
  'it',
  'pl',
  'tr',
  'ar',
  // Added: all remaining languages with ≥ 8M speakers whose scripts render
  // reliably with standard system fonts on current browsers.
  'zh', // Mandarin Chinese (Simplified)
  'hi', // Hindi
  'pt', // Portuguese
  'bn', // Bengali
  'ru', // Russian
  'ja', // Japanese
  'ko', // Korean
  'vi', // Vietnamese
  'fa', // Persian / Farsi (RTL)
  'ur', // Urdu (RTL)
  'th', // Thai
  'id', // Indonesian (covers Malay speakers via Bahasa)
  'he', // Hebrew (RTL)
  'nl', // Dutch
  'sv', // Swedish
  'cs', // Czech
  'el', // Greek
  'hu', // Hungarian
  'ro', // Romanian
  'uk', // Ukrainian
  // EU official languages with fewer than 8M speakers.
  'lv', // Latvian
  'bg', // Bulgarian (Cyrillic)
  'hr', // Croatian
  'da', // Danish
  'et', // Estonian
  'fi', // Finnish
  'ga', // Irish
  'lt', // Lithuanian
  'mt', // Maltese
  'sk', // Slovak
  'sl', // Slovenian
] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/**
 * Right-to-left locales. Used by the panel renderer to set `dir="rtl"`.
 * Keep in sync with the list of locales we ship translations for.
 */
export const RTL_LOCALES: readonly Locale[] = ['ar', 'fa', 'ur', 'he'];

export function isRtl(locale: Locale): boolean {
  return (RTL_LOCALES as readonly string[]).includes(locale);
}

export function isLocale(value: unknown): value is Locale {
  return (SUPPORTED_LOCALES as readonly unknown[]).includes(value);
}
