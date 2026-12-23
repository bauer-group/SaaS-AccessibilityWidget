/*!
 * BAUER GROUP Accessibility Widget — Core (on-demand bundle)
 * SPDX-License-Identifier: AGPL-3.0-only · © 2026 BAUER GROUP
 * AGPL-3.0-only or commercial (info@ge.bauer-group.com) — see LICENSE / LICENSING.md
 */
import {
  isLocale,
  LEGACY_PROFILE_IDS,
  POSITIONS,
  PROFILE_IDS,
  type FeatureId,
  type Locale,
  type Position,
  type ProfileId,
  type WidgetConfig,
  type WidgetState,
} from './types/index.js';
import type { WidgetOpenOptions } from './types/global.js';
import type { Action } from './action.js';
import { resolveConfig, type ResolvedConfig } from './config.js';
import { applyState } from './features/apply.js';
import { applyProfile, isProfileApplied, revertProfile } from './features/profile.js';
import { loadState, saveState, clearState } from './state.js';
import {
  coerceStep,
  createDefaultState,
  migrateLetterSpacing,
  sanitizeState,
  STEPS,
  TTS_RATES,
} from './shared/state.js';
import {
  featureName,
  openPanel,
  settingStatus,
  type Message,
  type PanelHandle,
} from './panel/panel.js';
import { dispatchWidgetEvent, type WidgetEventSource } from './util/events.js';
import { safeUrl } from './util/url.js';
import { readableText, ttsActive, ttsRate, ttsStart, ttsStop } from './features/tts.js';
import { savePanelPosition } from './panel/drag.js';
import { readGlobalConfig } from './util/global-config.js';
import { loadLocale } from './i18n/load.js';
import { readingMaskMount } from './features/reading-mask.js';
import { readingGuideMount } from './features/reading-guide.js';
import { ui } from './ui.js';

let panel: PanelHandle | null = null;
/** The config the open panel was opened with: in force for every action while it is open. */
let panelConfig: ResolvedConfig | null = null;
let lastTrigger: HTMLElement | null = null;
/** Profile IDs applyProfile() warned about with debug, each once per page. */
const warned = new Set<string>();
/** Set while dispatch() stops read aloud itself: the end of reading then dispatches nothing. */
let stopping = false;

/**
 * The config in force: the open panel's, else the host's, read from window
 * on every call (readGlobalConfig), not once at module load, so late
 * mutations — e.g. SPA navigation that rewrites AccessibilityWidgetConfig —
 * are honored.
 */
const config = (): ResolvedConfig =>
  panelConfig ?? resolveConfig(readGlobalConfig(), navigator.language);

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

function open(options: WidgetOpenOptions | undefined, source: WidgetEventSource): void {
  if (panel) return;
  // Own properties only, on a null prototype like readGlobalConfig(): a
  // polluted Object.prototype must not supply an option or config value
  // such as statementUrl (SEC-02).
  const opts = Object.assign(Object.create(null) as WidgetOpenOptions, options);
  const mergedInput: WidgetConfig = Object.assign(
    Object.create(null) as WidgetConfig,
    readGlobalConfig(),
    opts.config,
    opts.locale && opts.locale !== 'auto' ? { locale: opts.locale } : null,
  );
  const cfg = (panelConfig = resolveConfig(mergedInput, navigator.language));
  const state = current(cfg);
  const locale: Locale = resolveActiveLocale(cfg, state, opts.locale);
  // The loader's shadow root (PLAT-04), or one of the core's own.
  const root = ui(undefined, true)!;

  // Focus in the widget's shadow root shows as its host on the document.
  lastTrigger =
    opts.trigger ?? ((root.activeElement || document.activeElement) as HTMLElement | null);
  applyState(state, cfg.textSizeMode);

  panel = openPanel({
    ui: root,
    config: cfg,
    locale,
    state,
    // A valid opts.statementUrl wins over config.statementUrl — covers the
    // "open the widget with a one-off statement link" edge case. It gets the
    // same scheme allowlist as the config value; a rejected one falls back.
    statementUrl: safeUrl(opts.statementUrl) ?? cfg.statementUrl ?? undefined,
    dispatch: (action) => void dispatch(action, 'panel'),
  });
  dispatchWidgetEvent('open', { trigger: lastTrigger, source });
}

function close(source: WidgetEventSource): void {
  // Focus returns to the trigger from inside the panel, or when it is
  // nowhere. The panel is non-modal (PLAT-06): focus the visitor moved on
  // to the page stays there. Focus in the widget's shadow root (PLAT-04)
  // shows as its host on the document.
  const active = ui()?.activeElement || document.activeElement;
  const refocus = !active || active === document.body || !!panel?.root.contains(active);
  // Stops read aloud, whose end dispatches the state without it.
  panel?.destroy();
  panel = panelConfig = null;
  if (refocus) lastTrigger?.focus();
  lastTrigger = null;
  dispatchWidgetEvent('close', { source });
}

/** The level fields set() writes, and the feature each one switches. */
const LEVEL_SETTERS = {
  fontSizeLevel: 'fontSize',
  lineHeightLevel: 'lineHeight',
  letterSpacingLevel: 'letterSpacing',
  saturationLevel: 'saturation',
} as const;

const hasOwn = (o: object, key: string): boolean => Object.prototype.hasOwnProperty.call(o, key);

/** Stop read aloud without its end dispatching anything: the caller does. */
function stopReading(): void {
  stopping = true;
  ttsStop();
  stopping = false;
}

/**
 * Read aloud on or off (PLAT-09), a session toggle that is never stored
 * (ARCH-06). Reading starts only while the panel is open: closing it
 * stops reading, so nothing reads without a control to stop it. Its end,
 * at the end of the text or on an error, dispatches the state without it,
 * with the source that started it.
 */
function read(
  on: boolean,
  next: WidgetState,
  cfg: ResolvedConfig,
  source: WidgetEventSource,
): void {
  if (!on) {
    if (ttsActive()) stopReading();
  } else if (panel && !ttsActive()) {
    // Unmarked text is read in the panel's language.
    const [text, lang] = readableText(resolveActiveLocale(cfg, next));
    ttsStart(text, lang, next.ttsRate ?? 1, () => {
      if (!stopping) dispatch({ type: 'set', id: 'tts', value: false }, source);
    });
  }
  next.features.tts = ttsActive();
}

/**
 * Write setting `id` into `next`: a known feature toggle, or one of the
 * settable scalar fields, range-checked the same way sanitizeState()
 * validates stored state. Returns the status line for the open panel, or
 * null for anything else, prototype keys included.
 */
function setting(
  next: WidgetState,
  id: string,
  value: unknown,
  cfg: ResolvedConfig,
  source: WidgetEventSource,
): Message | null {
  // The panel control the setting belongs to, for the status line.
  let control: FeatureId | 'oversized';
  if (hasOwn(next.features, id)) {
    const feature = (control = id as FeatureId);
    if (feature === 'tts') read(Boolean(value), next, cfg, source);
    else {
      next.features[feature] = Boolean(value);
      // A switch pressed in the panel says on or off itself: the status
      // names it. A script call moves no focus, so it gets the value too.
      if (source === 'panel') return (T) => featureName(feature, T);
    }
  } else if (id === 'contrastMode') {
    // A mode, like a level, applies only while its feature is on, so the
    // mode and level setters switch the feature like the panel does: on
    // with a mode, above the base step; off with "off", at it.
    control = 'contrast';
    next.contrastMode = coerceStep(value, STEPS.contrast, next.contrastMode);
    next.features.contrast = next.contrastMode !== 'off';
  } else if (hasOwn(LEVEL_SETTERS, id)) {
    const key = id as keyof typeof LEVEL_SETTERS;
    const feature = (control = LEVEL_SETTERS[key]);
    // A letter spacing of 0.1 means 0.12; no other level has either step.
    next[key] = coerceStep<number>(migrateLetterSpacing(value), STEPS[feature], next[key]);
    next.features[feature] = next[key] !== STEPS[feature][0];
  } else if (id === 'oversized') {
    control = 'oversized';
    next.oversized = Boolean(value);
    if (source === 'panel') return (T) => T.aria.oversized;
  } else if (id === 'ttsRate') {
    // The read-aloud speed: stored, and in force at once for the text being read.
    const rate = (next.ttsRate = coerceStep(value, TTS_RATES, next.ttsRate ?? 1));
    ttsRate(rate);
    return (T, lang) => `${T.speech.speed}: ${rate.toLocaleString(lang)}×`;
  } else {
    if (cfg.debug) console.warn(`[aw] core.set: unknown id "${id}"; ignoring`);
    return null;
  }
  return (T) => settingStatus(control, next, T);
}

/** A FAB coordinate clamped into the viewport extent `max` (the FAB is 48 px). */
const clamp = (v: number, max: number): string =>
  `${Math.min(Math.max(0, v), Math.max(0, max - 48))}px`;

/** With `debug`, warn about the profile ID `id`, once per page (FEAT-04). */
function warnOnce(debug: boolean, id: string, message: string): void {
  if (!debug || warned.has(id)) return;
  warned.add(id);
  console.warn(`[aw] core.applyProfile: ${message}`);
}

/**
 * Show the FAB where `s` puts it: at its free position, clamped into the
 * viewport as the loader does, else in its chosen corner or the
 * configured `corner` (A11Y-11).
 */
function placeFab(s: WidgetState, corner: Position): void {
  const fab = ui()?.querySelector<HTMLElement>('[data-aw-fab]');
  if (!fab) return;
  const p = s.fabPosition;
  fab.className = fab.className.replace(/aw-fab--\S+/, `aw-fab--${s.fabCorner ?? corner}`);
  if (p) fab.setAttribute('data-aw-fab-pos', 'custom');
  else fab.removeAttribute('data-aw-fab-pos');
  // An empty value removes the property.
  fab.style.setProperty('--aw-fab-x', p ? clamp(p.x, innerWidth) : '');
  fab.style.setProperty('--aw-fab-y', p ? clamp(p.y, innerHeight) : '');
}

/**
 * The one action path (ARCH-07): every panel control (`source` 'panel'),
 * every API method ('api') and the loader ('loader') hand their change to
 * this function, which updates the state, stores it, applies it to the
 * page, updates the open panel, announces the change there and dispatches
 * the events — in that order. Returns false for an action it rejected
 * (an unknown id, profile or locale, a disabled feature): nothing changed.
 */
function dispatch(action: Action, source: WidgetEventSource): boolean {
  if (action.type === 'open') {
    open(action.options, source);
    return true;
  }
  if (action.type === 'close') {
    close(source);
    return true;
  }
  const cfg = config();
  const state = current(cfg);
  let next: WidgetState = { ...state, features: { ...state.features } };
  let message: Message | undefined;
  // The language the open panel is to show, where the action chose one.
  let lang: Locale | undefined;
  let store = true;
  // An event that comes before stateChange.
  let event: (() => void) | undefined;

  switch (action.type) {
    case 'set': {
      const { id } = action;
      if (cfg.disabledFeatures.has(id as never)) {
        if (cfg.debug)
          console.warn(`[aw] core.set: feature "${id}" is disabled by config; ignoring`);
        return false;
      }
      const status = setting(next, id, action.value, cfg, source);
      if (!status) return false;
      message = status;
      break;
    }
    case 'profile': {
      const { id } = action;
      // FEAT-04: a 1.x ID is a deprecated alias of the preset 2.0 renamed it
      // to; the event and the stored state carry the new ID.
      const i = (LEGACY_PROFILE_IDS as readonly string[]).indexOf(id);
      const profile = (i < 0 ? id : PROFILE_IDS[i]) as ProfileId;
      if (!PROFILE_IDS.includes(profile)) {
        // 2.0 removed "blind" (deprecated since 1.6): a host still calling it
        // learns why once, not on every call.
        if (id === 'blind') warnOnce(cfg.debug, id, '"blind" was removed in 2.0; ignoring');
        else if (cfg.debug)
          console.warn(`[aw] core.applyProfile: unknown profile "${id}"; ignoring`);
        return false;
      }
      if (i >= 0) warnOnce(cfg.debug, id, `"${id}" is deprecated, use "${profile}"`);
      // The preset skips features the host has disabled. A panel button
      // toggles; the API applies, and applying an applied profile changes
      // nothing.
      if (action.toggle && isProfileApplied(state, profile, cfg.disabledFeatures)) {
        next = revertProfile(state, profile, cfg.disabledFeatures);
        message = (T) => `${T.profiles[profile]}: ${T.values.off}`;
        break;
      }
      next = applyProfile(state, profile, cfg.disabledFeatures);
      message = (T) => T.profiles[profile];
      event = () => dispatchWidgetEvent('profileApplied', { profile, state: next, source });
      break;
    }
    case 'locale': {
      const { locale } = action;
      if (!isLocale(locale)) {
        if (cfg.debug)
          console.warn(`[aw] core.setLocale: "${locale}" is not a supported locale; ignoring`);
        return false;
      }
      lang = locale;
      if (state.locale === locale) {
        // Nothing to store; an open panel that shows another one switches.
        panel?.update(state, undefined, locale);
        return true;
      }
      next.locale = locale;
      // The open panel loads the locale's pack itself; for a closed one it
      // is fetched now, so that the panel opens in it (ARCH-09).
      if (!panel) void loadLocale(locale);
      event = () => dispatchWidgetEvent('localeChanged', { locale, source });
      break;
    }
    case 'position': {
      const { to } = action;
      if (to && typeof to === 'object') {
        // setPosition({ x, y }): the FAB alone moves.
        if (!Number.isFinite(to.x) || !Number.isFinite(to.y)) {
          if (cfg.debug) console.warn('[aw] setPosition: x and y must be finite numbers');
          return false;
        }
        next.fabPosition = { x: to.x, y: to.y };
        placeFab(next, cfg.position);
        break;
      }
      // A corner, or the configured one (null): FAB and panel go there,
      // forgetting where they were dragged to (A11Y-11).
      if (to && !POSITIONS.includes(to)) return false;
      const corner = to ?? cfg.position;
      delete next.fabPosition;
      if (to) next.fabCorner = to;
      else delete next.fabCorner;
      savePanelPosition(cfg.storageKey, null);
      placeFab(next, cfg.position);
      panel?.place(corner);
      message = (T) => `${T.aria.dragHandle}: ${T.position[corner]}`;
      break;
    }
    case 'reset': {
      // One reset, in place (ARCH-07): back to what a fresh page shows —
      // the initialFeatures, stored nowhere —, read aloud stopped, FAB and
      // panel in the configured corner, dragged positions forgotten
      // (A11Y-11), the panel in the configured language.
      stopReading();
      clearState(cfg.storageKey);
      savePanelPosition(cfg.storageKey, null);
      next = sanitizeState(null, cfg.initialFeatures);
      store = false;
      lang = cfg.locale;
      placeFab(next, cfg.position);
      panel?.place(cfg.position);
      message = (T) => T.resetDone;
      event = () => dispatchWidgetEvent('reset', { source });
      break;
    }
    default:
      // 'sync': what another tab stored, applied here; stored again nowhere,
      // so two tabs never echo each other's changes.
      store = false;
  }

  if (store) saveState(cfg.storageKey, next);
  applyState(next, cfg.textSizeMode);
  // An empty style="" stays on <html> once its last custom property is
  // removed; a fresh page has none. Read first: Chromium writes it lazily.
  const html = document.documentElement;
  if (html.getAttribute('style') === '') html.removeAttribute('style');
  panel?.update(next, message, lang);
  event?.();
  dispatchWidgetEvent('stateChange', { state: next, source });
  return true;
}

/**
 * Apply the state in force, with the text size mode in force. Also the
 * loader's mount() after destroy() (PLAT-11), with the core loaded: no
 * event, as nothing changed.
 */
function applyCurrent(): void {
  const cfg = config();
  applyState(current(cfg), cfg.textSizeMode);
}

/**
 * The core's part of the loader's attach() (PLAT-11): take the widget's
 * shadow root (PLAT-04), and show the open panel and the reading aids again
 * after the host replaced or emptied <body>.
 */
function mount(root?: ShadowRoot): void {
  ui(root);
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
  if (panel) close('api');
  applyState(createDefaultState());
}

/**
 * The core's API for the loader: each method hands its action to
 * dispatch(), as an API call unless the loader names another source (its
 * button opens and closes the panel).
 */
const api = {
  open: (options?: WidgetOpenOptions, source: WidgetEventSource = 'api'): void =>
    void dispatch({ type: 'open', options }, source),
  close: (source: WidgetEventSource = 'api'): void => void dispatch({ type: 'close' }, source),
  set: (id: string, value: unknown): void => void dispatch({ type: 'set', id, value }, 'api'),
  applyProfile: (id: string): boolean => dispatch({ type: 'profile', id }, 'api'),
  setLocale: (locale: string): boolean => dispatch({ type: 'locale', locale }, 'api'),
  setPosition: (to: { x: number; y: number } | null): void =>
    void dispatch({ type: 'position', to }, 'api'),
  reset: (): void => void dispatch({ type: 'reset' }, 'api'),
  getState: (): WidgetState => current(config()),
  apply: applyCurrent,
  /**
   * The stored settings changed in another tab (PLAT-11, the loader's
   * storage listener): apply them, show them in the open panel and tell
   * the host.
   */
  sync: (): void => void dispatch({ type: 'sync' }, 'loader'),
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
