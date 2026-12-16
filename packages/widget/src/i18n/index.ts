import type { Locale } from '../types/index.js';
import type { PanelProfileId, Translation } from './types.js';
import { de } from './de.js';
import { en } from './en.js';

/**
 * The translations in memory (ARCH-09). Only de and en ship in the core;
 * every other locale is a pack, `dist/i18n/<code>.json`, that load.ts
 * fetches on demand and adds here.
 */
export const translations: Partial<Record<Locale, Translation>> = { de, en };

/** The translation of `locale` if it is in memory, else English. */
export function t(locale: Locale): Translation {
  return translations[locale] ?? en;
}

export { en };
export type { PanelProfileId, Translation };
