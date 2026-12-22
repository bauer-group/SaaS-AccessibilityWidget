import type { Locale } from '../types/index.js';
import type { Translation } from './types.js';

// Original 8
import { de } from './de.js';
import { en } from './en.js';
import { fr } from './fr.js';
import { es } from './es.js';
import { it } from './it.js';
import { pl } from './pl.js';
import { tr } from './tr.js';
import { ar } from './ar.js';
// Added (all ≥ 8M speakers)
import { zh } from './zh.js';
import { hi } from './hi.js';
import { pt } from './pt.js';
import { bn } from './bn.js';
import { ru } from './ru.js';
import { ja } from './ja.js';
import { ko } from './ko.js';
import { vi } from './vi.js';
import { fa } from './fa.js';
import { ur } from './ur.js';
import { th } from './th.js';
import { id } from './id.js';
import { he } from './he.js';
import { nl } from './nl.js';
import { sv } from './sv.js';
import { cs } from './cs.js';
import { el } from './el.js';
import { hu } from './hu.js';
import { ro } from './ro.js';
import { uk } from './uk.js';
// EU official languages with fewer than 8M speakers
import { lv } from './lv.js';
import { bg } from './bg.js';
import { hr } from './hr.js';
import { da } from './da.js';
import { et } from './et.js';
import { fi } from './fi.js';
import { ga } from './ga.js';
import { lt } from './lt.js';
import { mt } from './mt.js';
import { sk } from './sk.js';
import { sl } from './sl.js';

/**
 * Every locale's translation, for the build, which writes the packs
 * (dist/i18n/<code>.json) of all but the embedded ones, and for the tests.
 * The bundles never import this module: the core embeds only de and en
 * (index.ts) and fetches the others (load.ts, ARCH-09).
 */
export const ALL_TRANSLATIONS: Record<Locale, Translation> = {
  de,
  en,
  fr,
  es,
  it,
  pl,
  tr,
  ar,
  zh,
  hi,
  pt,
  bn,
  ru,
  ja,
  ko,
  vi,
  fa,
  ur,
  th,
  id,
  he,
  nl,
  sv,
  cs,
  el,
  hu,
  ro,
  uk,
  lv,
  bg,
  hr,
  da,
  et,
  fi,
  ga,
  lt,
  mt,
  sk,
  sl,
};
