/*!
 * BAUER GROUP Accessibility Widget — Core (on-demand bundle)
 * SPDX-License-Identifier: AGPL-3.0-only · © 2026 BAUER GROUP
 * AGPL-3.0-only or commercial (info@ge.bauer-group.com) — see LICENSE / LICENSING.md
 */
import {
  isLocale,
  PROFILE_IDS,
  PROFILES,
  type FeatureId,
  type Locale,
  type ProfileId,
  type WidgetConfig,
  type WidgetState,
} from './types/index.js';
import { resolveConfig, type ResolvedConfig } from './config.js';
import { applyState } from './features/apply.js';
import { applyProfile } from './features/profile.js';
import { loadState, saveState, clearState } from './state.js';
import { coerceStep, createDefaultState, migrateLetterSpacing, STEPS } from './shared/state.js';
import { openPanel, settingStatus, type PanelHandle } from './panel/panel.js';
import { dispatchWidgetEvent } from './util/events.js';
import { safeUrl } from './util/url.js';
import { ttsActive } from './features/tts.js';
import { savePanelPosition } from './panel/drag.js';
import { readGlobalConfig } from './util/global-config.js';
import { loadLocale } from './i18n/load.js';
import { readingMaskMount } from './features/reading-mask.js';
import { readingGuideMount } from './features/reading-guide.js';

export interface CoreOpenOptions {
  trigger?: HTMLElement;
  config?: WidgetConfig;
  locale?: Locale | 'auto';
  statementUrl?: string;
}

let panel: PanelHandle | null = null;
let lastTrigger: HTMLElement | null = null;
let warnedBlind = false;

// The host config is read from window on every call (readGlobalConfig),
// not once at module load, so late mutations — e.g. SPA navigation that
// rewrites AccessibilityWidgetConfig — are honored.
const resolved = (): ResolvedConfig => resolveConfig(readGlobalConfig(), navigator.language);

/**
 * The state in force: the stored preferences (else the host's
 * initialFeatures), and whether read aloud is reading right now — a session
 * toggle that is never stored (ARCH-06), so an API change while it reads
 * does not switch it off.
 */
function current(cfg: ResolvedConfig): WidgetState {
  const state = loadState(cfg.storageKey, cfg.initialFeatures);
  state.features.tts = ttsActive();
  return state;
}

function resolveActiveLocale(
  config: ResolvedConfig,
  state: WidgetState,
  explicit?: Locale | 'auto',
): Locale {
  if (explicit && explicit !== 'auto' && isLocale(explicit)) return explicit;
  if (state.locale && isLocale(state.locale)) return state.locale;
  return config.locale;
}

function open(options?: CoreOpenOptions): void {
  if (panel) return;
  // Own properties only, on a null prototype like readGlobalConfig(): a
  // polluted Object.prototype must not supply an option or config value
  // such as statementUrl (SEC-02).
  const opts = Object.assign(Object.create(null) as CoreOpenOptions, options);
  const mergedInput: WidgetConfig = Object.assign(
    Object.create(null) as WidgetConfig,
    readGlobalConfig(),
    opts.config,
    opts.locale && opts.locale !== 'auto' ? { locale: opts.locale } : null,
  );
  const config: ResolvedConfig = resolveConfig(mergedInput, navigator.language);
  const state = current(config);
  const locale: Locale = resolveActiveLocale(config, state, opts.locale);

  lastTrigger = opts.trigger ?? (document.activeElement as HTMLElement | null);
  applyState(state, config.textSizeMode);

  panel = openPanel({
    config,
    locale,
    state,
    // A valid opts.statementUrl wins over config.statementUrl — covers the
    // "open the widget with a one-off statement link" edge case. It gets the
    // same scheme allowlist as the config value; a rejected one falls back.
    statementUrl: safeUrl(opts.statementUrl) ?? config.statementUrl ?? undefined,
    onClose: close,
    onStateChange: (next) => {
      dispatchWidgetEvent('stateChange', { state: next });
    },
  });
  dispatchWidgetEvent('open', { trigger: lastTrigger });
}

function close(): void {
  // Focus returns to the trigger from inside the panel, or when it is
  // nowhere. The panel is non-modal (PLAT-06): focus the visitor moved on
  // to the page stays there.
  const active = document.activeElement;
  const refocus = !active || active === document.body || !!panel?.root.contains(active);
  panel?.destroy();
  panel = null;
  if (refocus) lastTrigger?.focus();
  lastTrigger = null;
  dispatchWidgetEvent('close', {});
}

/** The level fields set() writes, and the feature each one switches. */
const LEVEL_SETTERS = {
  fontSizeLevel: 'fontSize',
  lineHeightLevel: 'lineHeight',
  letterSpacingLevel: 'letterSpacing',
  saturationLevel: 'saturation',
} as const;

function set(id: string, value: unknown): void {
  const cfg = resolved();
  if (cfg.disabledFeatures.has(id as never)) {
    if (cfg.debug) console.warn(`[aw] core.set: feature "${id}" is disabled by config; ignoring`);
    return;
  }
  const state = current(cfg);
  // The panel control the setting belongs to, for the open panel's status line.
  let control: FeatureId | 'oversized';
  // Whitelist what `set()` may write: a known feature toggle, or one of the
  // settable scalar fields (range-checked the same way loadState validates
  // persisted state). Anything else — including prototype keys — is ignored.
  if (Object.prototype.hasOwnProperty.call(state.features, id)) {
    control = id as FeatureId;
    state.features[control] = Boolean(value);
  } else if (id === 'contrastMode') {
    // A mode, like a level, applies only while its feature is on, so the
    // mode and level setters switch the feature like the panel does: on
    // with a mode, above the base step; off with "off", at it.
    control = 'contrast';
    state.contrastMode = coerceStep(value, STEPS.contrast, state.contrastMode);
    state.features.contrast = state.contrastMode !== 'off';
  } else if (Object.prototype.hasOwnProperty.call(LEVEL_SETTERS, id)) {
    const key = id as keyof typeof LEVEL_SETTERS;
    const feature = (control = LEVEL_SETTERS[key]);
    // A letter spacing of 0.1 means 0.12; no other level has either step.
    state[key] = coerceStep<number>(migrateLetterSpacing(value), STEPS[feature], state[key]);
    state.features[feature] = state[key] !== STEPS[feature][0];
  } else if (id === 'oversized') {
    control = 'oversized';
    state.oversized = Boolean(value);
  } else {
    if (cfg.debug) console.warn(`[aw] core.set: unknown id "${id}"; ignoring`);
    return;
  }
  saveState(cfg.storageKey, state);
  applyState(state, cfg.textSizeMode);
  panel?.update(state, (T) => settingStatus(control, state, T));
  dispatchWidgetEvent('stateChange', { state });
}

function applyProfileById(id: string): boolean {
  const cfg = resolved();
  if (!(PROFILE_IDS as readonly string[]).includes(id)) {
    if (cfg.debug) console.warn(`[aw] core.applyProfile: unknown profile "${id}"; ignoring`);
    return false;
  }
  if (id === 'blind' && !warnedBlind) {
    // FEAT-04: always, not only with debug — hosts must learn of the removal.
    warnedBlind = true;
    console.warn('[aw] applyProfile("blind") is deprecated and will be removed in 2.0');
  }
  const profile = id as ProfileId;
  // The preset skips features the host has disabled; applying an applied
  // profile changes nothing (the API applies, only the panel toggles).
  const next = applyProfile(current(cfg), profile, cfg.disabledFeatures);
  saveState(cfg.storageKey, next);
  applyState(next, cfg.textSizeMode);
  // "blind" has no panel label any more: name the settings it switched on.
  panel?.update(next, (T) =>
    profile === 'blind'
      ? Object.keys(PROFILES.blind.features!)
          .map((f) => T.features[f as FeatureId])
          .join(', ')
      : T.profiles[profile],
  );
  dispatchWidgetEvent('profileApplied', { profile, state: next });
  dispatchWidgetEvent('stateChange', { state: next });
  return true;
}

function setLocale(next: string): boolean {
  const cfg = resolved();
  if (!isLocale(next)) {
    if (cfg.debug)
      console.warn(`[aw] core.setLocale: "${next}" is not a supported locale; ignoring`);
    return false;
  }
  const state = current(cfg);
  if (state.locale === next) return true;
  const updated: WidgetState = { ...state, locale: next };
  saveState(cfg.storageKey, updated);
  // The open panel loads the locale's pack itself; for a closed one it is
  // fetched now, so that the panel opens in it (ARCH-09).
  if (panel) panel.setLocale(next);
  else void loadLocale(next);
  dispatchWidgetEvent('localeChanged', { locale: next });
  dispatchWidgetEvent('stateChange', { state: updated });
  return true;
}

function reset(): void {
  const cfg = resolved();
  clearState(cfg.storageKey);
  // The dragged panel position is a setting too (A11Y-11).
  savePanelPosition(cfg.storageKey, null);
  // Back to what a first visit shows: the initialFeatures, stored nowhere.
  const fresh = loadState(cfg.storageKey, cfg.initialFeatures);
  applyState(fresh, cfg.textSizeMode);
  panel?.update(fresh, (T) => T.resetDone);
  dispatchWidgetEvent('reset', {});
  dispatchWidgetEvent('stateChange', { state: fresh });
}

function getState(): WidgetState {
  return current(resolved());
}

/**
 * Apply the state in force, with the host's text size mode, and return it.
 * Also the loader's mount() after destroy() (PLAT-11), with the core
 * loaded: no event, as nothing changed.
 */
function applyCurrent(): WidgetState {
  const cfg = resolved();
  const state = current(cfg);
  applyState(state, cfg.textSizeMode);
  return state;
}

/**
 * The stored settings changed in another tab (PLAT-11, the loader's
 * storage listener): apply them, show them in the open panel and tell the
 * host. Stores nothing, so two tabs never echo each other's changes.
 */
function sync(): void {
  const state = applyCurrent();
  panel?.update(state);
  dispatchWidgetEvent('stateChange', { state });
}

/**
 * The core's part of the loader's attach() (PLAT-11): put the open panel
 * and the reading aids back after the host replaced or emptied <body>.
 */
function mount(): void {
  panel?.attach();
  readingMaskMount();
  readingGuideMount();
}

/**
 * The core's part of the loader's destroy() (PLAT-11): close the panel,
 * which stops speech, and undo every effect on the page — attributes on
 * <html>, reading aids, paused animations and media. The stored settings
 * stay.
 */
function destroy(): void {
  if (panel) close();
  applyState(createDefaultState());
}

const api = {
  open,
  close,
  set,
  applyProfile: applyProfileById,
  setLocale,
  reset,
  getState,
  apply: applyCurrent,
  sync,
  mount,
  destroy,
  version: __AW_VERSION__,
};

if (typeof window !== 'undefined') {
  window.AccessibilityWidgetCore = api;
  // Apply the state on load (ARCH-06): reading mask and guide and the script
  // part of pause animations exist only here. The loader warms the core when
  // one of them is on, so they come back after a reload without the panel.
  applyCurrent();
}

export default api;
