/**
 * Integration tests for the core bundle's public API (open/close/set/
 * applyProfile/setLocale/reset). We exercise the `AccessibilityWidgetCore`
 * object the way the loader actually uses it — via `window` — so locale
 * resolution, state persistence and event dispatch are all covered end-to-end.
 *
 * The tests import `core.ts` for its side-effect of attaching the API to
 * `window.AccessibilityWidgetCore`. Host config is injected by setting
 * `window.AccessibilityWidgetConfig` before each suite.
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { onWidgetEvent } from '../src/util/events.js';
import { loadState, saveState } from '../src/state.js';
import { t } from '../src/i18n/index.js';
import { ttsActive, ttsStop } from '../src/features/tts.js';
import { stubSpeech } from './speech-stub.js';
import { preloadPacks } from './packs.js';

import '../src/core.js';
import { activeEl, makeUi, widgetUi } from './ui.js';

/** The widget's shadow root (PLAT-04), else the document: where its UI is looked for. */
const ui = (): Document | ShadowRoot => widgetUi() ?? document;

/** `html` as the page's content, the widget's shadow host kept after it (PLAT-04). */
function setPage(html: string): void {
  const host = widgetUi()?.host;
  document.body.innerHTML = html;
  if (host) document.body.append(host);
}

// Window types come from src/globals.d.ts — don't redeclare here (that
// would create a merge conflict with other test files).

// Locale behaviour with every pack in memory; the loading is locale-packs.test.ts.
preloadPacks();

const STORAGE = 'aw-core-test';

function api() {
  const a = window.AccessibilityWidgetCore;
  if (!a) throw new Error('core API not attached to window');
  return a;
}

beforeEach(() => {
  document.body.replaceChildren();
  // A fresh shadow root for the widget, handed over as the loader does (PLAT-04).
  api().mount(makeUi());
  document.documentElement.removeAttribute('data-aw-contrast');
  localStorage.clear();
  window.AccessibilityWidgetConfig = { storageKey: STORAGE };
});

afterEach(() => {
  api().close();
});

describe('core.open — language (PLAT-09)', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('lang');
    vi.restoreAllMocks();
  });
  const panelLang = (): string | null | undefined =>
    ui().getElementById('aw-panel')?.getAttribute('lang');

  it('opens in the page language, the rule the loader labels the FAB by', () => {
    document.documentElement.lang = 'fr-CA';
    api().open({});
    expect(panelLang()).toBe('fr');
  });

  // V2-02: neither the page nor the browser language is supported.
  it('opens in English, else in the configured fallbackLocale', () => {
    document.documentElement.lang = 'is';
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('ka-GE');
    api().open({});
    expect(panelLang()).toBe('en');
    api().close();
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, fallbackLocale: 'fr' };
    api().open({});
    expect(panelLang()).toBe('fr');
    api().close();
    api().open({ config: { fallbackLocale: 'de' } });
    expect(panelLang()).toBe('de');
  });
});

describe('core.setLocale', () => {
  it('persists a supported locale to WidgetState under the configured key', () => {
    expect(api().setLocale('ja')).toBe(true);
    expect(loadState(STORAGE).locale).toBe('ja');
  });

  it('returns false and does not persist for an unsupported locale', () => {
    expect(api().setLocale('xx')).toBe(false);
    expect(loadState(STORAGE).locale).toBeUndefined();
  });

  it('dispatches localeChanged + stateChange events in that order', () => {
    const log: string[] = [];
    const offLocale = onWidgetEvent('localeChanged', (d) => log.push(`locale:${d.locale}`));
    const offState = onWidgetEvent('stateChange', () => log.push('state'));
    api().setLocale('fr');
    offLocale();
    offState();
    expect(log).toEqual(['locale:fr', 'state']);
  });

  it('is a no-op when the locale is already active', () => {
    api().setLocale('de');
    const handler = vi.fn();
    const off = onWidgetEvent('localeChanged', handler);
    expect(api().setLocale('de')).toBe(true);
    off();
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('core.applyProfile', () => {
  it('turns on the features a profile declares and persists them', () => {
    const ok = api().applyProfile('easierToSee');
    expect(ok).toBe(true);
    const saved = loadState(STORAGE);
    expect(saved.features.fontSize).toBe(true);
    expect(saved.features.contrast).toBe(true);
    expect(saved.contrastMode).toBe('high');
  });

  it('keeps the persisted locale, XL mode and FAB position', () => {
    saveState(STORAGE, {
      ...loadState(STORAGE),
      oversized: true,
      fabPosition: { x: 40, y: 60 },
      locale: 'fr',
    });
    api().applyProfile('easierToOperate');
    const saved = loadState(STORAGE);
    expect(saved.features.bigCursor).toBe(true);
    expect(saved.locale).toBe('fr');
    expect(saved.oversized).toBe(true);
    expect(saved.fabPosition).toEqual({ x: 40, y: 60 });
  });

  it('refuses unknown profile ids without mutating state', () => {
    const before = loadState(STORAGE);
    expect(api().applyProfile('nope')).toBe(false);
    expect(loadState(STORAGE)).toEqual(before);
  });

  it('strips features the host has disabled, even if the profile requests them', () => {
    window.AccessibilityWidgetConfig = {
      storageKey: STORAGE,
      disabledFeatures: ['tts', 'fontSize'],
    };
    api().applyProfile('easierToSee');
    const saved = loadState(STORAGE);
    // Profile wants fontSize: true, but config.disabledFeatures forbids it.
    expect(saved.features.fontSize).toBe(false);
    expect(saved.features.contrast).toBe(true);
  });

  // FEAT-04: the API applies (idempotent); only the panel button toggles.
  it('keeps a profile applied when applied twice', () => {
    api().applyProfile('easierToOperate');
    api().applyProfile('easierToOperate');
    const saved = loadState(STORAGE);
    expect(saved.features.bigCursor).toBe(true);
    expect(saved.profileUndo?.easierToOperate).toEqual({
      bigCursor: false,
      focusOutline: false,
      pauseAnimations: false,
    });
  });

  // FEAT-04: deprecated in 1.6, removed in 2.0.
  it('rejects the removed blind profile; with debug it says so once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const before = loadState(STORAGE);
      expect(api().applyProfile('blind')).toBe(false);
      expect(loadState(STORAGE)).toEqual(before);
      expect(warn).not.toHaveBeenCalled();
      window.AccessibilityWidgetConfig = { storageKey: STORAGE, debug: true };
      expect(api().applyProfile('blind')).toBe(false);
      expect(api().applyProfile('blind')).toBe(false);
      expect(loadState(STORAGE)).toEqual(before);
      const removals = warn.mock.calls.filter(([m]) => String(m).includes('"blind"'));
      expect(removals).toHaveLength(1);
      expect(String(removals[0]?.[0])).toContain('removed in 2.0');
      // An unknown ID still warns on every call.
      api().applyProfile('nope');
      api().applyProfile('nope');
      expect(warn.mock.calls.filter(([m]) => String(m).includes('"nope"'))).toHaveLength(2);
    } finally {
      warn.mockRestore();
    }
  });

  // FEAT-04: the 1.x IDs are deprecated aliases of the presets 2.0 renamed.
  it('applies a preset by its 1.x ID and reports and stores the 2.0 ID', () => {
    const handler = vi.fn();
    const off = onWidgetEvent('profileApplied', handler);
    expect(api().applyProfile('seizureSafe')).toBe(true);
    off();
    expect(handler.mock.calls[0]?.[0]?.profile).toBe('reduceMotion');
    const saved = loadState(STORAGE);
    expect(saved.features.pauseAnimations).toBe(true);
    expect(saved.features.grayscale).toBe(true);
    expect(Object.keys(saved.profileUndo ?? {})).toEqual(['reduceMotion']);
  });

  it('maps every 1.x ID to its preset; with debug each warns once', () => {
    const renamed = {
      visionImpaired: 'easierToSee',
      motor: 'easierToOperate',
      cognitive: 'easierToRead',
      seizureSafe: 'reduceMotion',
      adhd: 'fewerDistractions',
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      for (const [old, id] of Object.entries(renamed)) {
        localStorage.clear();
        expect(api().applyProfile(old)).toBe(true);
        expect(Object.keys(loadState(STORAGE).profileUndo ?? {})).toEqual([id]);
      }
      expect(warn).not.toHaveBeenCalled();
      window.AccessibilityWidgetConfig = { storageKey: STORAGE, debug: true };
      api().applyProfile('motor');
      api().applyProfile('motor');
      api().applyProfile('easierToOperate');
      expect(warn.mock.calls.map(([m]) => String(m))).toEqual([
        '[aw] core.applyProfile: "motor" is deprecated, use "easierToOperate"',
      ]);
    } finally {
      warn.mockRestore();
    }
  });

  it('dispatches profileApplied with the profile id and resulting state', () => {
    const handler = vi.fn();
    const off = onWidgetEvent('profileApplied', handler);
    api().applyProfile('easierToRead');
    off();
    expect(handler).toHaveBeenCalledTimes(1);
    const detail = handler.mock.calls[0]?.[0];
    expect(detail?.profile).toBe('easierToRead');
    expect(detail?.state.features.dyslexiaFont).toBe(true);
  });
});

describe('core.reset', () => {
  // A11Y-11: the dragged panel position is a setting like any other.
  it('also forgets the dragged panel position', () => {
    localStorage.setItem(`${STORAGE}-pos`, JSON.stringify({ x: 10, y: 20 }));
    saveState(STORAGE, { ...loadState(STORAGE), fabCorner: 'top-left' });
    api().reset();
    expect(localStorage.getItem(`${STORAGE}-pos`)).toBeNull();
    expect(loadState(STORAGE).fabCorner).toBeUndefined();
  });
});

describe('core.set', () => {
  it('flips a feature flag and applies it to <html>', () => {
    api().set('grayscale', true);
    expect(document.documentElement.hasAttribute('data-aw-grayscale')).toBe(true);
    expect(loadState(STORAGE).features.grayscale).toBe(true);
  });

  it('ignores a set() call for a feature the host has disabled', () => {
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, disabledFeatures: ['tts'] };
    api().set('tts', true);
    expect(loadState(STORAGE).features.tts).toBe(false);
  });

  it('writes a known scalar field, range-checked against the allowed steps', () => {
    api().set('fontSizeLevel', 1.4);
    expect(loadState(STORAGE).fontSizeLevel).toBe(1.4);
    // An out-of-domain value is rejected, leaving the previous value intact.
    api().set('fontSizeLevel', 9999);
    expect(loadState(STORAGE).fontSizeLevel).toBe(1.4);
  });

  // FEAT-14: saturation lower or higher, or back to its default (off).
  it('sets the saturation level and switches the feature with it', () => {
    const html = document.documentElement;
    api().set('saturationLevel', 0.5);
    expect(loadState(STORAGE)).toMatchObject({
      saturationLevel: 0.5,
      features: { saturation: true },
    });
    expect(html.getAttribute('data-aw-saturation')).toBe('low');
    api().set('saturationLevel', 1.5);
    expect(loadState(STORAGE).saturationLevel).toBe(0.5);
    api().set('saturationLevel', 2);
    expect(html.getAttribute('data-aw-saturation')).toBe('high');
    api().set('saturationLevel', 1);
    expect(loadState(STORAGE)).toMatchObject({
      saturationLevel: 1,
      features: { saturation: false },
    });
    expect(html.hasAttribute('data-aw-saturation')).toBe(false);
  });

  // A level only applies while its feature is on, so the level setters
  // switch the feature: on above the base step, off at it.
  it('switches the feature with its level so the level takes effect', () => {
    const html = document.documentElement;
    api().set('fontSizeLevel', 1.4);
    expect(loadState(STORAGE).features.fontSize).toBe(true);
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.4');
    api().set('fontSizeLevel', 1);
    expect(loadState(STORAGE).features.fontSize).toBe(false);
    expect(html.hasAttribute('data-aw-font-scale')).toBe(false);

    api().set('lineHeightLevel', 2);
    api().set('letterSpacingLevel', 0.05);
    const s = loadState(STORAGE);
    expect(s.features.lineHeight && s.features.letterSpacing).toBe(true);
    expect(html.getAttribute('data-aw-line-height')).toBe('2');
    expect(html.getAttribute('data-aw-letter-spacing')).toBe('0.05em');
    api().set('lineHeight', false);
    expect(html.hasAttribute('data-aw-line-height')).toBe(false);
  });

  it('switches contrast with its mode, like the panel radiogroup', () => {
    const html = document.documentElement;
    api().set('contrastMode', 'dark');
    expect(loadState(STORAGE).features.contrast).toBe(true);
    expect(html.getAttribute('data-aw-contrast')).toBe('dark');
    api().set('contrastMode', 'off');
    expect(loadState(STORAGE).features.contrast).toBe(false);
    expect(html.hasAttribute('data-aw-contrast')).toBe(false);
  });

  it('accepts the pre-1.6 letter spacing 0.1 as the 0.12 em top step', () => {
    api().set('letterSpacingLevel', 0.1);
    expect(loadState(STORAGE).letterSpacingLevel).toBe(0.12);
    expect(document.documentElement.getAttribute('data-aw-letter-spacing')).toBe('0.12em');
  });

  it('ignores unknown ids and never persists arbitrary or prototype keys', () => {
    api().set('garbage', 'x');
    api().set('__proto__', { polluted: true });
    const saved = loadState(STORAGE) as unknown as Record<string, unknown>;
    expect(saved.garbage).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('core.reset', () => {
  // ARCH-07: one reset, in place, whoever asks.
  const click = (selector: string): void => ui().querySelector<HTMLElement>(selector)!.click();

  it('the panel button clears the stored state too, and the initialFeatures come back', () => {
    window.AccessibilityWidgetConfig = {
      storageKey: STORAGE,
      initialFeatures: { focusOutline: true },
    };
    api().open({});
    click('[data-feature="focusOutline"]');
    click('[data-feature="grayscale"]');
    expect(loadState(STORAGE).features.focusOutline).toBe(false);
    const events: unknown[] = [];
    const off = onWidgetEvent('reset', (d) => events.push(d));
    click('[data-aw-action="reset"]');
    off();
    expect(events).toEqual([{ source: 'panel' }]);
    expect(localStorage.getItem(STORAGE)).toBeNull();
    const html = document.documentElement;
    expect(html.getAttribute('data-aw-focus')).toBe('1');
    expect(html.hasAttribute('data-aw-grayscale')).toBe(false);
    expect(ui().querySelector('[data-feature="focusOutline"]')!.getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('shows the open panel in the configured language again', () => {
    api().open({});
    api().setLocale('de');
    expect(ui().getElementById('aw-panel')!.lang).toBe('de');
    api().reset();
    expect(ui().getElementById('aw-panel')!.lang).toBe('en');
  });

  it('puts the FAB back in the configured corner with the panel closed', () => {
    const fab = document.createElement('button');
    fab.className = 'aw-fab aw-fab--top-left';
    fab.setAttribute('data-aw-fab', '1');
    widgetUi()!.append(fab);
    api().setPosition({ x: 10, y: 20 });
    expect(fab.getAttribute('data-aw-fab-pos')).toBe('custom');
    api().reset();
    expect(fab.className).toBe('aw-fab aw-fab--bottom-right');
    expect(fab.hasAttribute('data-aw-fab-pos')).toBe(false);
    expect(fab.style.getPropertyValue('--aw-fab-x')).toBe('');
  });

  it('leaves no empty style attribute on <html>', () => {
    const html = document.documentElement;
    html.removeAttribute('style');
    api().set('fontSizeLevel', 1.4);
    expect(html.style.getPropertyValue('--aw-font-scale')).toBe('1.4');
    api().reset();
    expect(html.hasAttribute('style')).toBe(false);
  });

  it('clears persisted state and dispatches reset + stateChange', () => {
    // Prime with some customised state.
    saveState(STORAGE, {
      ...loadState(STORAGE),
      features: { ...loadState(STORAGE).features, grayscale: true },
      contrastMode: 'high',
      locale: 'ja',
    });

    const events: string[] = [];
    const offReset = onWidgetEvent('reset', () => events.push('reset'));
    const offState = onWidgetEvent('stateChange', () => events.push('state'));
    api().reset();
    offReset();
    offState();

    const fresh = loadState(STORAGE);
    expect(fresh.features.grayscale).toBe(false);
    expect(fresh.contrastMode).toBe('off');
    expect(fresh.locale).toBeUndefined();
    expect(events).toEqual(['reset', 'state']);
  });
});

// V1-03: the initialFeatures are in force without being stored.
describe('initialFeatures', () => {
  beforeEach(() => {
    window.AccessibilityWidgetConfig = {
      storageKey: STORAGE,
      initialFeatures: { focusOutline: true },
    };
  });

  it('show in the panel and are stored only with the first change', () => {
    api().open({});
    const focus = ui().querySelector('[data-feature="focusOutline"]')!;
    expect(focus.getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem(STORAGE)).toBeNull();
    ui().querySelector<HTMLElement>('[data-feature="grayscale"]')!.click();
    expect(loadState(STORAGE).features).toMatchObject({ focusOutline: true, grayscale: true });
  });

  it('are stored with the first API change too', () => {
    expect(api().getState().features.focusOutline).toBe(true);
    api().set('bigCursor', true);
    expect(loadState(STORAGE).features).toMatchObject({ focusOutline: true, bigCursor: true });
  });

  it('come back with reset(), which stores nothing', () => {
    api().set('focusOutline', false);
    api().reset();
    expect(localStorage.getItem(STORAGE)).toBeNull();
    expect(api().getState().features.focusOutline).toBe(true);
    expect(document.documentElement.getAttribute('data-aw-focus')).toBe('1');
  });
});

// `true` for a feature with levels used to leave its level at the default,
// which has no effect on the page.
describe('a feature with levels, switched on without one', () => {
  const html = document.documentElement;
  const CASES = [
    ['fontSize', 'fontSizeLevel', 1.2, 'data-aw-font-scale', '1.2', 1.6],
    ['lineHeight', 'lineHeightLevel', 1.8, 'data-aw-line-height', '1.8', 2],
    ['letterSpacing', 'letterSpacingLevel', 0.05, 'data-aw-letter-spacing', '0.05em', 0.12],
    ['contrast', 'contrastMode', 'high', 'data-aw-contrast', 'high', 'dark'],
    ['saturation', 'saturationLevel', 0.5, 'data-aw-saturation', 'low', 2],
  ] as const;

  /** The value the open panel shows for `id`. */
  function shown(id: string): string | null {
    const tile = ui().querySelector(`[data-feature="${id}"]`)!;
    return id === 'contrast'
      ? tile.querySelector('[aria-checked="true"]')!.getAttribute('data-v')
      : tile.querySelector('.aw-feat-badge')!.textContent;
  }

  it.each(CASES)('initialFeatures: %s starts at its first step', (id, key, level, attr, value) => {
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, initialFeatures: { [id]: true } };
    api().open({});
    expect(api().getState()[key]).toBe(level);
    expect(html.getAttribute(attr)).toBe(value);
    expect(shown(id)).toBe(String(level));
    expect(localStorage.getItem(STORAGE)).toBeNull();

    // Off by the visitor, then back with the reset, level included.
    api().set(id, false);
    expect(html.hasAttribute(attr)).toBe(false);
    api().reset();
    expect(api().getState()[key]).toBe(level);
    expect(html.getAttribute(attr)).toBe(value);
    expect(shown(id)).toBe(String(level));
  });

  it.each(CASES)('set(%s, true) uses its first step', (id, key, level, attr, value) => {
    api().open({});
    api().set(id, true);
    expect(loadState(STORAGE)).toMatchObject({ features: { [id]: true }, [key]: level });
    expect(html.getAttribute(attr)).toBe(value);
    expect(shown(id)).toBe(String(level));
  });

  it.each(CASES)('set(%s, true) keeps a level chosen before', (id, key, _level, _attr, _v, top) => {
    api().set(key, top);
    api().set(id, false);
    api().set(id, true);
    expect(loadState(STORAGE)).toMatchObject({ features: { [id]: true }, [key]: top });
  });

  it('changes the level of no other feature', () => {
    saveState(STORAGE, {
      ...loadState(STORAGE),
      features: { ...loadState(STORAGE).features, contrast: true },
    });
    api().set('fontSize', true);
    expect(loadState(STORAGE)).toMatchObject({ fontSizeLevel: 1.2, contrastMode: 'off' });
  });
});

describe('core.open / close', () => {
  it('creates a dialog on open() and removes it on close()', () => {
    api().open({});
    expect(ui().querySelector('[data-aw-panel]')).not.toBeNull();
    api().close();
    expect(ui().querySelector('[data-aw-panel]')).toBeNull();
  });

  it('is idempotent — a second open() while already open is a no-op', () => {
    api().open({});
    const first = ui().querySelector('[data-aw-panel]');
    api().open({});
    const second = ui().querySelector('[data-aw-panel]');
    expect(first).toBe(second); // same node, not re-created
  });

  // PLAT-06: non-modal, so close() does not pull focus away from the page.
  it('returns focus to the trigger only when it was in the panel or nowhere', () => {
    const trigger = document.createElement('button');
    const input = document.createElement('input');
    document.body.append(trigger, input);
    const panel = (): HTMLElement => ui().getElementById('aw-panel')!;

    api().open({ trigger });
    expect(panel().contains(activeEl())).toBe(true);
    api().close();
    expect(activeEl()).toBe(trigger);

    api().open({ trigger });
    (activeEl() as HTMLElement).blur();
    api().close();
    expect(activeEl()).toBe(trigger);

    api().open({ trigger });
    input.focus();
    api().close();
    expect(activeEl()).toBe(input);
  });

  it('dispatches the open event with the trigger element attached to detail', () => {
    const trigger = document.createElement('button');
    const handler = vi.fn();
    const off = onWidgetEvent('open', handler);
    api().open({ trigger });
    off();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0]?.[0]?.trigger).toBe(trigger);
  });

  it('a valid open({ statementUrl }) overrides config.statementUrl', () => {
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, statementUrl: '/statement' };
    api().open({ statementUrl: 'https://example.com/a11y' });
    expect(ui().querySelector<HTMLAnchorElement>('.aw-footer-link')?.getAttribute('href')).toBe(
      'https://example.com/a11y',
    );
  });

  it('validates open({ statementUrl }) and falls back to config.statementUrl', () => {
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, statementUrl: '/statement' };
    api().open({ statementUrl: 'java\tscript:alert(1)' });
    expect(ui().querySelector<HTMLAnchorElement>('.aw-footer-link')?.getAttribute('href')).toBe(
      '/statement',
    );
  });

  it('takes no option or config value from a polluted Object.prototype', () => {
    const proto = Object.prototype as Record<string, unknown>;
    proto.statementUrl = 'https://evil.example/a11y';
    try {
      window.AccessibilityWidgetConfig = { storageKey: STORAGE };
      api().open({});
      expect(ui().querySelector('[data-aw-panel]')).not.toBeNull();
      expect(ui().querySelector('.aw-footer-link')).toBeNull();
    } finally {
      delete proto.statementUrl;
    }
  });

  it('renders no statement link for an unsafe open({ statementUrl }) without config', () => {
    api().open({ statementUrl: '\njavascript:alert(1)' });
    expect(ui().querySelector('[data-aw-panel]')).not.toBeNull();
    expect(ui().querySelector('.aw-footer-link')).toBeNull();
  });

  it('setLocale() while the panel is open re-renders in the new language', () => {
    api().open({ locale: 'en' });
    const titleBefore = ui().querySelector<HTMLElement>('#aw-panel-title')?.textContent;
    api().setLocale('de');
    const titleAfter = ui().querySelector<HTMLElement>('#aw-panel-title')?.textContent;
    expect(titleBefore).not.toBe(titleAfter);
    expect(titleAfter).toBe('Barrierefreiheit');
  });
});

describe('API changes while the panel is open', () => {
  // Regression (ARCH-04): set(), applyProfile() and reset() refreshed the
  // panel from the state copy taken at open(), so it showed stale values and
  // its next toggle persisted that copy, silently undoing the API change.
  const en = t('en');
  const control = (sel: string): HTMLElement => ui().querySelector<HTMLElement>(sel)!;
  const liveText = (): string | null | undefined => ui().querySelector('.aw-live')?.textContent;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('set() shows the new value and survives the next in-panel toggle', () => {
    api().open({});
    api().set('grayscale', true);
    expect(control('[data-feature="grayscale"]').getAttribute('aria-checked')).toBe('true');

    control('[data-feature="bigCursor"]').click();
    const saved = loadState(STORAGE);
    expect(saved.features.grayscale).toBe(true);
    expect(saved.features.bigCursor).toBe(true);
  });

  it('set() of a scalar updates its control and survives the next toggle', () => {
    api().open({});
    api().set('contrastMode', 'dark');
    api().set('oversized', true);
    expect(control('[data-feature="contrast"] [data-v="dark"]').getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(control('[data-aw-action="oversized"]').getAttribute('aria-checked')).toBe('true');

    control('[data-feature="grayscale"]').click();
    const saved = loadState(STORAGE);
    expect(saved.contrastMode).toBe('dark');
    expect(saved.oversized).toBe(true);
  });

  it("set('contrast', false) checks the Off mode and announces it", () => {
    // Regression: the radiogroup and the status read the stored contrastMode
    // only, so "Dark" stayed checked and was announced on a page without
    // contrast.
    api().open({ locale: 'en' });
    control('[data-feature="contrast"] [data-v="dark"]').click();
    api().set('contrast', false);
    const checked = ui().querySelector('[data-feature="contrast"] [aria-checked="true"]');
    expect(checked?.getAttribute('data-v')).toBe('off');
    vi.advanceTimersByTime(150);
    expect(liveText()).toBe(`${en.features.contrast}: ${en.contrastLabels.off}`);
    expect(document.documentElement.hasAttribute('data-aw-contrast')).toBe(false);
    // The stored mode comes back with set('contrast', true).
    api().set('contrast', true);
    expect(
      ui().querySelector('[data-feature="contrast"] [aria-checked="true"]')?.getAttribute('data-v'),
    ).toBe('dark');
  });

  it('applyProfile() shows the profile and survives the next in-panel toggle', () => {
    api().open({});
    api().applyProfile('easierToSee');
    expect(control('[data-feature="fontSize"] .aw-feat-badge').textContent).toBe('1.4');

    control('[data-feature="grayscale"]').click();
    const saved = loadState(STORAGE);
    expect(saved.features.fontSize).toBe(true);
    expect(saved.features.contrast).toBe(true);
    expect(saved.features.grayscale).toBe(true);
  });

  it('reset() clears the panel and the next toggle does not bring old values back', () => {
    api().open({});
    control('[data-feature="grayscale"]').click();
    api().reset();
    expect(control('[data-feature="grayscale"]').getAttribute('aria-checked')).toBe('false');

    control('[data-feature="bigCursor"]').click();
    const saved = loadState(STORAGE);
    expect(saved.features.grayscale).toBe(false);
    expect(saved.features.bigCursor).toBe(true);
  });

  it('announces each API change in the live region', () => {
    api().open({ locale: 'en' });
    const expectStatus = (text: string): void => {
      vi.advanceTimersByTime(150);
      expect(liveText()).toBe(text);
    };
    api().set('grayscale', true);
    expectStatus(`${en.features.grayscale}: ${en.values.on}`);
    api().set('contrastMode', 'dark');
    expectStatus(`${en.features.contrast}: ${en.contrastLabels.dark}`);
    api().set('oversized', false);
    expectStatus(`${en.aria.oversized}: ${en.values.off}`);
    api().applyProfile('easierToOperate');
    expectStatus(`${en.profiles.easierToOperate}: ${en.values.on}`);
    api().reset();
    expectStatus(en.resetDone);
  });

  // ARCH-06: read aloud is a session toggle; the core adds it to the stored state.
  it('keeps reading through API changes; set("tts", false) and reset() stop it', () => {
    stubSpeech();
    setPage('<main><p>One. Two.</p></main>');
    try {
      api().open({ locale: 'en' });
      const tile = control('[data-feature="tts"]');
      tile.click();
      api().set('grayscale', true);
      api().applyProfile('easierToOperate');
      expect(tile.getAttribute('aria-checked')).toBe('true');
      expect(api().getState().features.tts).toBe(true);
      expect(loadState(STORAGE).features.tts).toBe(false);
      api().set('tts', false);
      expect(tile.getAttribute('aria-checked')).toBe('false');
      tile.click();
      api().reset();
      expect(ttsActive()).toBe(false);
    } finally {
      ttsStop();
      vi.unstubAllGlobals();
    }
  });

  it('announces in the language the panel shows', () => {
    const de = t('de');
    api().open({ locale: 'de' });
    api().set('grayscale', true);
    vi.advanceTimersByTime(150);
    expect(liveText()).toBe(`${de.features.grayscale}: ${de.values.on}`);
  });
});

describe('core.destroy (PLAT-11)', () => {
  it('closes the panel and undoes every effect on the page, keeping the settings', () => {
    const html = document.documentElement;
    api().open({});
    for (const id of ['grayscale', 'readingMask', 'readingGuide', 'pauseAnimations']) {
      api().set(id, true);
    }
    expect(html.hasAttribute('data-aw-grayscale')).toBe(true);
    const closed = vi.fn();
    const off = onWidgetEvent('close', closed);
    api().destroy();
    off();
    expect(closed).toHaveBeenCalledTimes(1);
    expect(ui().getElementById('aw-panel')).toBeNull();
    expect(ui().querySelector('.aw-reading-mask, .aw-reading-guide')).toBeNull();
    expect(
      Array.from(html.attributes, (a) => a.name).filter((n) => n.startsWith('data-aw-')),
    ).toEqual([]);
    expect(loadState(STORAGE).features).toMatchObject({ grayscale: true, readingMask: true });
    // Nothing open: a second call has nothing to close.
    api().destroy();
    expect(closed).toHaveBeenCalledTimes(1);
  });
});

describe('core.sync (PLAT-11)', () => {
  // The FAB follows in the loader's storage listener, before it calls sync()
  // (loader.test.ts).
  it('shows settings another tab stored, the corner too, and stores nothing', () => {
    const fab = document.createElement('button');
    fab.className = 'aw-fab aw-fab--bottom-right';
    fab.setAttribute('data-aw-fab', '1');
    document.body.append(fab);
    localStorage.setItem(`${STORAGE}-pos`, JSON.stringify({ x: 30, y: 40 }));
    api().open({ trigger: fab });
    const panel = ui().getElementById('aw-panel')!;
    const stored = loadState(STORAGE);
    stored.features.grayscale = true;
    stored.fabCorner = 'top-left';
    saveState(STORAGE, stored);
    const changes = vi.fn();
    const off = onWidgetEvent('stateChange', changes);
    const setItem = vi.spyOn(localStorage, 'setItem');
    const removeItem = vi.spyOn(localStorage, 'removeItem');
    api().sync();
    off();
    expect(changes).toHaveBeenCalledWith({
      state: expect.objectContaining({ fabCorner: 'top-left' }),
      source: 'loader',
    });
    expect(document.documentElement.getAttribute('data-aw-grayscale')).toBe('1');
    expect(panel.querySelector('[data-feature="grayscale"]')!.getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(panel.classList.contains('aw-panel--top-left')).toBe(true);
    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
    setItem.mockRestore();
    removeItem.mockRestore();
    api().set('grayscale', false);
  });
});

describe('core.mount (PLAT-11)', () => {
  it('keeps the open panel and the reading aids in the shadow root when <body> is emptied', () => {
    const root = widgetUi()!;
    const fab = document.createElement('button');
    fab.setAttribute('data-aw-fab', '1');
    root.append(fab);
    api().open({ trigger: fab });
    api().set('readingMask', true);
    api().set('readingGuide', true);
    const panel = root.getElementById('aw-panel')!;
    const aids = Array.from(root.querySelectorAll('.aw-reading-mask, .aw-reading-guide'));
    expect(aids).toHaveLength(2);
    // As the loader puts the host back into an emptied <body> (PLAT-04).
    document.body.replaceChildren();
    document.body.append(root.host);
    api().mount(root);
    expect(fab.nextSibling).toBe(panel);
    for (const aid of aids) expect(aid.parentNode).toBe(root);
    // In place: nothing moves.
    api().mount(root);
    expect(fab.nextSibling).toBe(panel);
    api().set('readingMask', false);
    api().set('readingGuide', false);
  });
});

// ARCH-07: one action path. A change fires the same events whether the
// panel or the API made it; only `source` tells them apart.
describe('one action path (ARCH-07)', () => {
  type Logged = [name: string, detail: Record<string, unknown>];
  const NAMES = [
    'stateChange',
    'open',
    'close',
    'profileApplied',
    'localeChanged',
    'reset',
  ] as const;

  /** Every widget event `run` dispatches, in order. */
  function record(run: () => void): Logged[] {
    const log: Logged[] = [];
    const offs = NAMES.map((name) =>
      onWidgetEvent(name, (detail) => log.push([name, detail as Record<string, unknown>])),
    );
    try {
      run();
    } finally {
      for (const off of offs) off();
    }
    return log;
  }
  const withoutSource = (log: Logged[]): Logged[] =>
    log.map(([name, { source: _, ...rest }]) => [name, rest]);
  const sources = (log: Logged[]): unknown[] => log.map(([, detail]) => detail.source);
  const click = (selector: string): void => ui().querySelector<HTMLElement>(selector)!.click();
  const chooseLanguage = (locale: string): void => {
    const select = ui().querySelector<HTMLSelectElement>('select.aw-lang')!;
    select.value = locale;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const CASES: [string, () => void, () => unknown][] = [
    ['a switch', () => click('[data-feature="grayscale"]'), () => api().set('grayscale', true)],
    [
      'a stepper button',
      () => click('[data-feature="fontSize"] [data-v="1"]'),
      () => api().set('fontSizeLevel', 1.2),
    ],
    [
      'a contrast mode',
      () => click('[data-feature="contrast"] [data-v="dark"]'),
      () => api().set('contrastMode', 'dark'),
    ],
    ['XL mode', () => click('[data-aw-action="oversized"]'), () => api().set('oversized', true)],
    [
      'a profile',
      () => click('[data-profile="easierToOperate"]'),
      () => api().applyProfile('easierToOperate'),
    ],
    ['the language', () => chooseLanguage('fr'), () => api().setLocale('fr')],
    [
      'the position reset',
      () => click('[data-aw-action="position"]:not([data-v])'),
      () => api().setPosition(null),
    ],
    ['the reset', () => click('[data-aw-action="reset"]'), () => api().reset()],
  ];

  it.each(CASES)('%s fires the same events from the panel and the API', (_, inPanel, call) => {
    api().open({ locale: 'en' });
    const fromPanel = record(inPanel);
    api().close();
    localStorage.clear();
    api().open({ locale: 'en' });
    const fromApi = record(() => void call());
    expect(fromPanel.length).toBeGreaterThan(0);
    expect(withoutSource(fromApi)).toEqual(withoutSource(fromPanel));
    expect(new Set(sources(fromPanel))).toEqual(new Set(['panel']));
    expect(new Set(sources(fromApi))).toEqual(new Set(['api']));
  });

  it('names the source of opening and closing', () => {
    const named = (log: Logged[]): unknown[][] => log.map(([name, d]) => [name, d.source]);
    const escape = (): boolean =>
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    // The loader's button opens and closes the panel as 'loader'.
    expect(named(record(() => api().open({}, 'loader')))).toEqual([['open', 'loader']]);
    expect(named(record(() => click('[data-aw-action="close"]')))).toEqual([['close', 'panel']]);
    api().open({});
    expect(named(record(escape))).toEqual([['close', 'panel']]);
    api().open({});
    expect(named(record(() => api().close('loader')))).toEqual([['close', 'loader']]);
    expect(named(record(() => api().open({})))).toEqual([['open', 'api']]);
    expect(named(record(() => api().close()))).toEqual([['close', 'api']]);
  });

  it('dispatches a change from another tab as the loader', () => {
    saveState(STORAGE, { ...loadState(STORAGE), oversized: true });
    const log = record(() => api().sync());
    expect(log).toEqual([['stateChange', { state: loadState(STORAGE), source: 'loader' }]]);
  });

  it('fires profileApplied only for applying, not for taking back', () => {
    api().open({});
    click('[data-profile="easierToOperate"]');
    const log = record(() => click('[data-profile="easierToOperate"]'));
    expect(log.map(([name]) => name)).toEqual(['stateChange']);
    expect(loadState(STORAGE).features.bigCursor).toBe(false);
  });

  it('dispatches nothing for a rejected action', () => {
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, disabledFeatures: ['grayscale'] };
    expect(
      record(() => {
        api().set('grayscale', true);
        api().set('nope', true);
        api().applyProfile('nope');
        api().setLocale('xx');
        api().setPosition({ x: Infinity, y: 0 });
      }),
    ).toEqual([]);
  });

  it('setPosition({ x, y }) moves the FAB, clamped into the viewport, and stores it', () => {
    const fab = document.createElement('button');
    fab.className = 'aw-fab aw-fab--bottom-right';
    fab.setAttribute('data-aw-fab', '1');
    widgetUi()!.append(fab);
    const log = record(() => api().setPosition({ x: 40, y: 99_999 }));
    expect(fab.getAttribute('data-aw-fab-pos')).toBe('custom');
    expect(fab.style.getPropertyValue('--aw-fab-x')).toBe('40px');
    expect(fab.style.getPropertyValue('--aw-fab-y')).toBe(`${window.innerHeight - 48}px`);
    expect(loadState(STORAGE).fabPosition).toEqual({ x: 40, y: 99_999 });
    expect(log).toEqual([
      [
        'stateChange',
        { state: expect.objectContaining({ fabPosition: { x: 40, y: 99_999 } }), source: 'api' },
      ],
    ]);
    api().setPosition(null);
    expect(fab.hasAttribute('data-aw-fab-pos')).toBe(false);
    expect(fab.style.getPropertyValue('--aw-fab-x')).toBe('');
    expect(loadState(STORAGE).fabPosition).toBeUndefined();
  });

  // PLAT-09: read aloud starts in the open panel, from the tile or the API,
  // and its end carries the source that started it.
  it('reads aloud on set("tts", true) while the panel is open, and ends as the API', () => {
    const speech = stubSpeech();
    setPage('<main><p>One.</p></main>');
    try {
      api().set('tts', true);
      expect(ttsActive()).toBe(false);
      api().open({ locale: 'en' });
      api().set('tts', true);
      expect(ttsActive()).toBe(true);
      const log = record(() => speech.finish());
      expect(ttsActive()).toBe(false);
      expect(log).toEqual([
        [
          'stateChange',
          {
            state: expect.objectContaining({ features: expect.objectContaining({ tts: false }) }),
            source: 'api',
          },
        ],
      ]);
    } finally {
      ttsStop();
      vi.unstubAllGlobals();
    }
  });
});

// ARCH-06: reading mask and guide exist only in the core. Last in this file:
// it evaluates a second core instance, which window.AccessibilityWidgetCore
// then points to.
describe('core load', () => {
  it('applies the stored state, so the reading aids come back after a reload', async () => {
    const stored = loadState(STORAGE);
    stored.features.readingMask = true;
    stored.features.readingGuide = true;
    saveState(STORAGE, stored);
    vi.resetModules();
    await import('../src/core.js');
    // Made before the core has the shadow root; in it once the loader hands
    // it over (PLAT-04).
    const root = widgetUi()!;
    expect(root.querySelector('.aw-reading-mask')).toBeNull();
    api().mount(root);
    expect(root.querySelector('.aw-reading-mask')).not.toBeNull();
    expect(root.querySelector('.aw-reading-guide')).not.toBeNull();
    api().set('readingMask', false);
    api().set('readingGuide', false);
    expect(root.querySelector('.aw-reading-mask, .aw-reading-guide')).toBeNull();
  });

  // PLAT-04: without the loader (a loader of an older release in the cache,
  // or the core alone) the core makes a shadow host of its own for the panel.
  it('opens the panel in a shadow host of its own without the loader', async () => {
    document.body.replaceChildren();
    vi.resetModules();
    await import('../src/core.js');
    api().open({});
    const hosts = document.querySelectorAll('accessibility-widget-root');
    expect(hosts).toHaveLength(1);
    const root = hosts[0]!.shadowRoot!;
    expect(root.mode).toBe('open');
    expect(root.getElementById('aw-panel')).not.toBeNull();
    // The widget CSS adopted into it.
    expect(root.adoptedStyleSheets).toHaveLength(1);
    api().close();
    // Put back when the page emptied <body>.
    document.body.replaceChildren();
    api().open({});
    expect(hosts[0]!.parentNode).toBe(document.body);
  });
});
