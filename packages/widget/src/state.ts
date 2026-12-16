import type { FeatureId, WidgetState } from './types/index.js';
import { warnIfDebug } from './util/debug.js';
import { readStored, sanitizeState, sessionOff } from './shared/state.js';

/**
 * The stored preferences, validated (shared/state.ts, as the loader reads
 * them). Without stored features (a first visit, or only a FAB position
 * stored) the host's `initialFeatures` are in force: they stay in memory,
 * and the first save — a change by the visitor or the API — stores them
 * together with that change (V1-03).
 */
export function loadState(
  storageKey: string,
  initial?: Readonly<Partial<Record<FeatureId, boolean>>>,
): WidgetState {
  return sanitizeState(
    readStored(storageKey, (err) =>
      warnIfDebug(`loadState("${storageKey}") failed, falling back to defaults`, err),
    ),
    initial,
  );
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
