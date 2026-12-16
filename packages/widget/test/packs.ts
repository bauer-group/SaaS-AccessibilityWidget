import { translations } from '../src/i18n/index.js';
import { ALL_TRANSLATIONS } from '../src/i18n/all.js';

/**
 * Put every locale pack in memory, as if the panel had loaded each one
 * (ARCH-09), for tests of locale behaviour other than the loading itself
 * (that is locale-packs.test.ts). Vitest isolates test files, so this
 * stays within the calling file.
 */
export function preloadPacks(): void {
  Object.assign(translations, ALL_TRANSLATIONS);
}
