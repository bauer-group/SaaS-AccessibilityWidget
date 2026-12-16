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
