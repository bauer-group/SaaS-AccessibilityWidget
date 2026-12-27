/**
 * The state model the loader and the core share (ARCH-11): the steps of
 * every level, the defaults, and the validation and migration of the state
 * stored in localStorage. The prepaint script and the loader apply the
 * stored state when they run, the core on every change; all read it with
 * readStored() and sanitizeState() (the prepaint script with its host part,
 * sanitizeHostState()), so a stored state means the same in every bundle.
 *
 * Ships in the loader and the prepaint script: keep it small, and free of
 * object spread (ES2018, which esbuild lowers to helpers for their ES2017
 * target).
 */
import {
  CONTRAST_MODES,
  FEATURE_IDS,
  POSITIONS,
  LEGACY_PROFILE_IDS,
  PROFILE_IDS,
  type FeatureId,
  type WidgetState,
} from '../types/widget.js';
import { SUPPORTED_LOCALES } from '../types/locale.js';

const FONT_SIZE = [1, 1.2, 1.4, 1.6] as const;
const LINE_HEIGHT = [1.5, 1.8, 2.0] as const;
// Top step 0.12 em = WCAG 1.4.12 (was 0.1 em before 1.6; see migrateLetterSpacing).
const LETTER_SPACING = [0, 0.05, 0.12] as const;
// Colour saturation (FEAT-14): the default first, then lower and higher.
const SATURATION = [1, 0.5, 2] as const;

/**
 * The steps of each level setting: the first is the default, which the panel
 * shows as off; the second is in force for a feature switched on without a
 * level (useFirstStep()).
 */
export const STEPS = {
  fontSize: FONT_SIZE,
  lineHeight: LINE_HEIGHT,
  letterSpacing: LETTER_SPACING,
  saturation: SATURATION,
  contrast: CONTRAST_MODES,
};

/** Selectable read-aloud speeds (PLAT-09), `SpeechSynthesisUtterance.rate` values. */
export const TTS_RATES = [0.75, 1, 1.25, 1.5] as const;

/** Fields with a fixed set of values: [key, values]. */
type Fields = [string, readonly unknown[]][];

/** The levels and the contrast mode, whose first value is the default. */
const LEVELS: Fields = [
  ['fontSizeLevel', FONT_SIZE],
  ['lineHeightLevel', LINE_HEIGHT],
  ['letterSpacingLevel', LETTER_SPACING],
  ['saturationLevel', SATURATION],
  ['contrastMode', CONTRAST_MODES],
];

/** The optional fields, absent unless valid. */
const OPTIONAL: Fields = [
  ['locale', SUPPORTED_LOCALES],
  ['fabCorner', POSITIONS],
  ['ttsRate', TTS_RATES],
];

/**
 * The top letter-spacing step was 0.1 em before 1.6 and is 0.12 em (WCAG
 * 1.4.12) since; a stored or scripted 0.1 means that top step.
 */
export const migrateLetterSpacing = (v: unknown): unknown => (v === 0.1 ? 0.12 : v);

/** `value` if it is one of `steps`, else `fallback`. */
export const coerceStep = <T>(value: unknown, steps: readonly T[], fallback: T): T =>
  steps.includes(value as T) ? (value as T) : fallback;

/**
 * JSON replacer and reviver that turn the session-only toggles off (ARCH-06):
 * read aloud is on while it reads, and structure navigation is a view of
 * the open panel. Neither is a stored preference: the core stores them off,
 * and readStored() drops an `on` stored by 1.5 or earlier.
 */
export const sessionOff = (key: string, value: unknown): unknown =>
  key === 'tts' || key === 'structureNav' ? false : value;

type Rec = Record<string, unknown>;

/** `v` if it is an object, else an empty one: stored JSON can be anything. */
const obj = (v: unknown): Rec => (v && typeof v === 'object' ? v : {}) as Rec;

/**
 * The JSON stored under `key`, with the session-only toggles off; null when
 * nothing is stored, undefined when it cannot be read or parsed (`onError`
 * gets why). Untrusted: pass it through sanitizeState().
 */
export function readStored(key: string, onError: (err: unknown) => void): unknown {
  try {
    // Nothing stored: getItem() returns null, which parses as null.
    return JSON.parse(localStorage.getItem(key) as string, sessionOff);
  } catch (err) {
    onError(err);
  }
}

/**
 * Copy the valid values of `fields` from `src` to `out`. `fill` puts the
 * default (the first value) in place of an invalid one.
 */
function copyFields(fields: Fields, src: Rec, out: Rec, fill?: boolean): void {
  for (const [key, values] of fields) {
    const v = migrateLetterSpacing(src[key]);
    if (values.includes(v)) out[key] = v;
    else if (fill) out[key] = values[0];
  }
}

/** The part of a state that shows on the host page (shared/host-effects.ts). */
export type HostState = Pick<
  WidgetState,
  | 'features'
  | 'fontSizeLevel'
  | 'lineHeightLevel'
  | 'letterSpacingLevel'
  | 'saturationLevel'
  | 'contrastMode'
>;

/**
 * Give the features of `s` that are on at their default level, which counts
 * as off, their first step after it: what a plain `true` means in the host's
 * initialFeatures and in set(). With `only`, that feature alone.
 */
export function useFirstStep(s: HostState, only?: FeatureId): void {
  const out = s as unknown as Rec;
  for (const [key, steps] of LEVELS) {
    // fontSizeLevel belongs to fontSize, contrastMode to contrast.
    const id = key.replace(/Level|Mode/, '') as FeatureId;
    if (s.features[id] && out[key] === steps[0] && (!only || only === id)) out[key] = steps[1];
  }
}

/**
 * The features and levels of stored JSON, checked as in sanitizeState():
 * all the prepaint script (prepaint.ts) needs, without the lists of the
 * locales, corners, speeds and profiles, which it would otherwise ship.
 * Features from `initial` come without a level, so they get their first
 * step; stored ones keep the level stored with them.
 */
export function sanitizeHostState(raw: unknown, initial?: unknown): HostState {
  const p = obj(raw);
  const features = obj(p.features || initial);
  const s = { features: {} } as HostState;
  for (const id of FEATURE_IDS) s.features[id] = !!features[id];
  copyFields(LEVELS, p, s, true);
  if (!p.features) useFirstStep(s);
  return s;
}

/**
 * A valid state from stored JSON. localStorage is same-origin writable, so
 * every field is checked against its domain before it reaches a `data-aw-*`
 * attribute, a custom property or a class name: features only by known id
 * and as booleans, levels only as one of their steps (else the default),
 * locale, corner and read-aloud speed only from their lists, the FAB
 * position only as finite numbers. Anything else is dropped.
 *
 * Without stored features (a first visit, or only a FAB position stored)
 * the host's `initial` features are in force (V1-03).
 */
export function sanitizeState(raw: unknown, initial?: unknown): WidgetState {
  const p = obj(raw);
  const s = sanitizeHostState(p, initial) as Rec & WidgetState;
  copyFields(OPTIONAL, p, s);
  // Off by default, so an absent flag reads as off.
  s.oversized = !!p.oversized;
  const pos = obj(p.fabPosition);
  if (Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
    s.fabPosition = { x: pos.x as number, y: pos.y as number };
  }
  // FEAT-04: the values a profile replaced flow back into the state when it
  // is taken back, so they get the same checks: known profiles, known
  // features and levels, valid values. A record stored under a profile's
  // 1.x ID moves to its 2.0 ID; one of the removed "blind" goes.
  const undo = p.profileUndo as Rec;
  if (undo && typeof undo === 'object') {
    const out: Record<string, Rec> = (s.profileUndo = {});
    PROFILE_IDS.forEach((id, i) => {
      const src = (undo[id] || undo[LEGACY_PROFILE_IDS[i]!]) as Rec;
      if (!src || typeof src !== 'object') return;
      const snap: Rec = (out[id] = {});
      for (const f of FEATURE_IDS) if (f in src) snap[f] = !!src[f];
      copyFields(LEVELS, src, snap);
    });
  }
  return s;
}

/** The state of a first visit: every feature off, every level at its default. */
export const createDefaultState = (): WidgetState => sanitizeState(null);
