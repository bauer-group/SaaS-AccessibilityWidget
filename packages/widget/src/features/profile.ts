import {
  PROFILE_IDS,
  PROFILES,
  type FeatureId,
  type ProfileId,
  type ProfileSnapshot,
  type WidgetState,
} from '../types/index.js';
import { createDefaultState } from '../shared/state.js';

type Setting = keyof ProfileSnapshot;
type Value = boolean | number | string;

/** Level settings of a preset and the feature each one belongs to. */
const LEVELS = [
  ['fontSizeLevel', 'fontSize'],
  ['lineHeightLevel', 'lineHeight'],
  ['letterSpacingLevel', 'letterSpacing'],
  ['contrastMode', 'contrast'],
] as const;

const read = (state: WidgetState, key: Setting): Value =>
  key in state.features
    ? state.features[key as FeatureId]
    : state[key as (typeof LEVELS)[number][0]];

/**
 * The settings of profile `id` as [setting, value] pairs, without features
 * the host disabled (and their levels): a preset never re-enables them.
 */
export function presetOf(id: ProfileId, disabled: ReadonlySet<FeatureId>): [Setting, Value][] {
  const preset = PROFILES[id];
  const out: [Setting, Value][] = [];
  for (const [f, on] of Object.entries(preset.features ?? {})) {
    if (!disabled.has(f as FeatureId)) out.push([f as FeatureId, on]);
  }
  for (const [key, feature] of LEVELS) {
    const value = preset[key];
    if (value !== undefined && !disabled.has(feature)) out.push([key, value]);
  }
  return out;
}

/** `state` with `values` written over it; never mutates `state`. */
function write(state: WidgetState, values: [Setting, Value][]): WidgetState {
  const next = { ...state, features: { ...state.features } };
  for (const [key, value] of values) {
    if (key in next.features) next.features[key as FeatureId] = value as boolean;
    else (next as Record<string, unknown>)[key] = value;
  }
  return next;
}

/**
 * A profile is applied (aria-pressed, A11Y-13) while applying it again would
 * change nothing: all its settings are in force, whatever else is. A profile
 * without a setting the host left enabled is never applied.
 */
export function isProfileApplied(
  state: WidgetState,
  id: ProfileId,
  disabled: ReadonlySet<FeatureId> = new Set(),
): boolean {
  const preset = presetOf(id, disabled);
  return preset.length > 0 && preset.every(([key, value]) => read(state, key) === value);
}

/**
 * Apply profile `id`. Changes only what the preset defines, so non-feature
 * prefs (locale, XL mode, FAB position) survive, and remembers the values it
 * replaced in `state.profileUndo[id]` (FEAT-04), so that `revertProfile()`
 * can take exactly this change back. Applying an applied profile changes
 * nothing and keeps the values it remembered. Applying it again after one of
 * its settings was changed adds the values it replaces now to that record:
 * the settings the first press changed still go back with the next press.
 */
export function applyProfile(
  state: WidgetState,
  id: ProfileId,
  disabled: ReadonlySet<FeatureId> = new Set(),
): WidgetState {
  const changed = presetOf(id, disabled).filter(([key, value]) => read(state, key) !== value);
  if (!changed.length) return write(state, []);
  const before = Object.fromEntries(changed.map(([key]) => [key, read(state, key)]));
  const next = write(state, changed);
  next.profileUndo = { ...state.profileUndo, [id]: { ...state.profileUndo?.[id], ...before } };
  return next;
}

/**
 * Take back applied profile `id`: every setting its activation changed gets
 * its previous value again (with no record, e.g. after a reset or when the
 * settings were chosen one by one: the default). A setting another applied
 * profile also uses keeps its value, so that profile stays applied.
 */
export function revertProfile(
  state: WidgetState,
  id: ProfileId,
  disabled: ReadonlySet<FeatureId> = new Set(),
): WidgetState {
  const before = state.profileUndo?.[id];
  const kept = new Set<Setting>();
  for (const other of PROFILE_IDS) {
    if (other !== id && isProfileApplied(state, other, disabled)) {
      for (const [key] of presetOf(other, disabled)) kept.add(key);
    }
  }
  const restore: [Setting, Value][] = [];
  const defaults = createDefaultState();
  for (const [key] of presetOf(id, disabled)) {
    const value = before ? before[key] : read(defaults, key);
    if (value !== undefined && !kept.has(key)) restore.push([key, value]);
  }
  const next = write(state, restore);
  const undo = { ...state.profileUndo };
  delete undo[id];
  next.profileUndo = undo;
  return next;
}
