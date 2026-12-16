import { describe, it, expect } from 'vitest';
import { translations, t, type PanelProfileId } from '../src/i18n/index.js';
import { ALL_TRANSLATIONS } from '../src/i18n/all.js';
import { FEATURE_IDS, PROFILE_IDS, CONTRAST_MODES, SUPPORTED_LOCALES } from '../src/types/index.js';

describe('i18n completeness', () => {
  it('provides translations for every supported locale', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(ALL_TRANSLATIONS[locale]).toBeDefined();
    }
  });

  it('every locale has all feature labels', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const T = ALL_TRANSLATIONS[locale];
      for (const id of FEATURE_IDS) {
        expect(T.features[id], `${locale}.features.${id}`).toBeTruthy();
      }
      // The deprecated "blind" profile has no panel button, hence no label.
      for (const id of PROFILE_IDS.filter((p) => p !== 'blind')) {
        expect(T.profiles[id as PanelProfileId], `${locale}.profiles.${id}`).toBeTruthy();
      }
      for (const mode of CONTRAST_MODES) {
        expect(T.contrastLabels[mode], `${locale}.contrastLabels.${mode}`).toBeTruthy();
      }
    }
  });
});

describe('embedded locales (ARCH-09)', () => {
  it('embeds de and en in the core, the others are packs', () => {
    expect(Object.keys(translations).sort()).toEqual(['de', 'en']);
  });

  it('t() falls back to English for a locale not in memory', () => {
    expect(t('de')).toBe(ALL_TRANSLATIONS.de);
    expect(t('fr')).toBe(ALL_TRANSLATIONS.en);
  });
});

/** Every string of a translation by its path, e.g. `featureDescriptions.tts`. */
function strings(value: object, path = ''): [string, string][] {
  return Object.entries(value).flatMap(([key, v]: [string, unknown]) =>
    typeof v === 'string' ? [[path + key, v]] : strings(v as object, `${path}${key}.`),
  );
}

/**
 * Proper nouns, brands and numbers: the same in every language, so they
 * are no words to translate (`WCAG 1.4.12`, `TTS`, `ADHD`).
 */
const PROPER_NOUNS = /\b(?:WCAG|TTS|ADHD)\b|\d+(?:\.\d+)*/g;

/** A sentence: it ends like one, or has three words to translate. */
function isSentence(text: string): boolean {
  if (/[.…!?]$/.test(text)) return true;
  return (text.replace(PROPER_NOUNS, '').match(/\p{L}{2,}/gu) ?? []).length >= 3;
}

describe('translation completeness (FEAT-10)', () => {
  const english = strings(ALL_TRANSLATIONS.en);

  it('gives every locale each string English has, and no other', () => {
    const keys = english.map(([key]) => key).sort();
    for (const locale of SUPPORTED_LOCALES) {
      const own = strings(ALL_TRANSLATIONS[locale]);
      expect(own.map(([key]) => key).sort(), locale).toEqual(keys);
      for (const [key, text] of own) expect(text.trim(), `${locale}.${key}`).not.toBe('');
    }
  });

  it('translates every sentence: none is the English one', () => {
    const sentences = new Map(english.filter(([, text]) => isSentence(text)));
    const copies = SUPPORTED_LOCALES.filter((locale) => locale !== 'en').flatMap((locale) =>
      strings(ALL_TRANSLATIONS[locale])
        .filter(([key, text]) => sentences.get(key) === text)
        .map(([key]) => `${locale}.${key}`),
    );
    expect(copies).toEqual([]);
  });

  it('checks sentences, not words that languages share', () => {
    const sentence = ['Settings reset.', 'Loading…', 'Reset all settings', 'Thick focus ring'];
    expect(sentence.map(isSentence)).toEqual([true, true, true, true]);
    // A word or a name is the same in many languages ("Contrast" in Dutch).
    const word = ['Contrast', 'ADHD / focus', 'Read aloud (TTS)', 'Normal'];
    expect(word.map(isSentence)).toEqual([false, false, false, false]);
    expect(isSentence('Sets spacing per WCAG 1.4.12.')).toBe(true);
  });
});
