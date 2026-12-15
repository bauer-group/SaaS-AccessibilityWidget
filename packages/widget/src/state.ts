import {
  DEFAULT_STATE,
  FEATURE_IDS,
  POSITIONS,
  PROFILE_IDS,
  isLocale,
  type WidgetState,
  type FeatureId,
  type ContrastMode,
  type ProfileSnapshot,
} from './types/index.js';
import { warnIfDebug } from './util/debug.js';
import { migrateLetterSpacing } from './features/host-effects.js';
import { TTS_RATES } from './features/tts.js';

export const STEPS = {
  fontSize: [1, 1.2, 1.4, 1.6] as const,
  lineHeight: [1.5, 1.8, 2.0] as const,
  // Top step 0.12 em = WCAG 1.4.12 (was 0.1 em before 1.6; see migrateLetterSpacing).
  letterSpacing: [0, 0.05, 0.12] as const,
  contrast: ['off', 'high', 'dark', 'invert'] as const satisfies readonly ContrastMode[],
};

/** Keep a numeric step value only if it's one of the known steps, else fall back. */
export function coerceStep(value: unknown, steps: readonly number[], fallback: number): number {
  return typeof value === 'number' && steps.includes(value) ? value : fallback;
}

/** Keep a contrast mode only if it's one of the supported modes, else fall back. */
export function coerceContrastMode(value: unknown, fallback: ContrastMode): ContrastMode {
  return typeof value === 'string' && (STEPS.contrast as readonly string[]).includes(value)
    ? (value as ContrastMode)
    : fallback;
}

/**
 * Session-only toggles (ARCH-06): read aloud is on while it reads, and
 * structure navigation is a view of the open panel. Neither is a stored
 * preference, so neither comes back after a reload.
 */
const SESSION_FEATURES: readonly string[] = ['tts', 'structureNav'];

/**
 * JSON replacer and reviver that turn the session-only toggles off: saveState
 * stores them off, and loadState drops an `on` stored by 1.5 or earlier.
 */
const sessionOff = (key: string, value: unknown): unknown =>
  SESSION_FEATURES.includes(key) ? false : value;

/**
 * Rebuild the feature map from `fresh` (the canonical key set) and overlay only
 * known feature ids, coercing each to a boolean. Unknown keys from a poisoned
 * or stale localStorage payload are dropped rather than persisted forward.
 */
function sanitizeFeatures(
  raw: unknown,
  fresh: Record<FeatureId, boolean>,
): Record<FeatureId, boolean> {
  const out = { ...fresh };
  if (raw && typeof raw === 'object') {
    const src = raw as Record<string, unknown>;
    for (const id of FEATURE_IDS) {
      if (src[id] !== undefined) out[id] = Boolean(src[id]);
    }
  }
  return out;
}

/**
 * Keep only known profiles, known settings and valid values of a persisted
 * `profileUndo` — the values flow back into the state when a profile is
 * taken back.
 */
function sanitizeProfileUndo(raw: unknown): WidgetState['profileUndo'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: NonNullable<WidgetState['profileUndo']> = {};
  for (const id of PROFILE_IDS) {
    const src = (raw as Record<string, unknown>)[id];
    if (!src || typeof src !== 'object') continue;
    const snap: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(src)) {
      const steps = LEVEL_STEPS[key as keyof typeof LEVEL_STEPS] as readonly unknown[] | undefined;
      if ((FEATURE_IDS as readonly string[]).includes(key)) snap[key] = Boolean(value);
      else if (steps?.includes(value)) snap[key] = value;
    }
    out[id] = snap as ProfileSnapshot;
  }
  return out;
}

const LEVEL_STEPS = {
  fontSizeLevel: STEPS.fontSize,
  lineHeightLevel: STEPS.lineHeight,
  letterSpacingLevel: STEPS.letterSpacing,
  contrastMode: STEPS.contrast,
};

export function createDefaultState(): WidgetState {
  return {
    ...DEFAULT_STATE,
    features: { ...DEFAULT_STATE.features },
  };
}

/**
 * The stored preferences, validated. Without stored features (a first visit,
 * or only a FAB position stored) the host's `initialFeatures` are in force:
 * they stay in memory, and the first save — a change by the visitor or the
 * API — stores them together with that change (V1-03).
 */
export function loadState(
  storageKey: string,
  initial?: Readonly<Partial<Record<FeatureId, boolean>>>,
): WidgetState {
  const fresh = createDefaultState();
  try {
    const parsed = JSON.parse(
      localStorage.getItem(storageKey) || '{}',
      sessionOff,
    ) as Partial<WidgetState>;
    // Re-validate every persisted field against its known domain. localStorage
    // is same-origin-writable, so treat its contents as untrusted: clamp step
    // values to the real steps, the contrast mode to a supported mode, and drop
    // unknown feature keys — otherwise a poisoned payload flows straight into a
    // `data-aw-*` attribute / CSS custom property.
    const next: WidgetState = {
      features: sanitizeFeatures(parsed.features || initial, fresh.features),
      fontSizeLevel: coerceStep(parsed.fontSizeLevel, STEPS.fontSize, fresh.fontSizeLevel),
      lineHeightLevel: coerceStep(parsed.lineHeightLevel, STEPS.lineHeight, fresh.lineHeightLevel),
      letterSpacingLevel: coerceStep(
        migrateLetterSpacing(parsed.letterSpacingLevel),
        STEPS.letterSpacing,
        fresh.letterSpacingLevel,
      ),
      contrastMode: coerceContrastMode(parsed.contrastMode, fresh.contrastMode),
      // Off by default (DEFAULT_STATE), so an absent flag reads as off.
      oversized: Boolean(parsed.oversized),
    };
    // Preserve optional runtime-override fields. Without these the next save
    // (triggered by any feature toggle) would wipe the user's language
    // choice and their dragged FAB position.
    if (typeof parsed.locale === 'string' && isLocale(parsed.locale)) {
      next.locale = parsed.locale;
    }
    if (
      parsed.fabPosition &&
      typeof parsed.fabPosition.x === 'number' &&
      typeof parsed.fabPosition.y === 'number'
    ) {
      next.fabPosition = { x: parsed.fabPosition.x, y: parsed.fabPosition.y };
    }
    if ((POSITIONS as readonly unknown[]).includes(parsed.fabCorner)) {
      next.fabCorner = parsed.fabCorner;
    }
    if ((TTS_RATES as readonly unknown[]).includes(parsed.ttsRate)) {
      next.ttsRate = parsed.ttsRate;
    }
    const undo = sanitizeProfileUndo(parsed.profileUndo);
    if (undo) next.profileUndo = undo;
    return next;
  } catch (err) {
    warnIfDebug(`loadState("${storageKey}") failed, falling back to defaults`, err);
    fresh.features = sanitizeFeatures(initial, fresh.features);
    return fresh;
  }
}

export function saveState(storageKey: string, state: WidgetState): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state, sessionOff));
  } catch (err) {
    // Quota exceeded / storage disabled (Safari Private Mode, Intelligent Tracking Prevention, …).
    warnIfDebug(`saveState("${storageKey}") failed — preferences will not persist`, err);
  }
}

export function clearState(storageKey: string): void {
  try {
    localStorage.removeItem(storageKey);
  } catch (err) {
    warnIfDebug(`clearState("${storageKey}") failed`, err);
  }
}

export function hasAnyFeatureOn(state: WidgetState): boolean {
  return Object.values(state.features).some(Boolean);
}

export function setFeature(state: WidgetState, id: FeatureId, on: boolean): WidgetState {
  return { ...state, features: { ...state.features, [id]: on } };
}
