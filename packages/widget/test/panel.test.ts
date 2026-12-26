/**
 * Panel-level integration tests: open the real panel into jsdom through the
 * core, as the loader does, simulate user interactions, and assert DOM +
 * state + event side-effects. The panel stores nothing itself: its controls
 * hand their actions to the core's dispatch() (ARCH-07).
 *
 * Covers the bugs that slipped past the unit tests in earlier rounds:
 *   - drag handlers dropping after a state change (bug #1)
 *   - focus, scroll offset and the live region lost on every toggle, back when
 *     each click rebuilt the panel (ARCH-04): the panel is now built once per
 *     open and updated in place, so these tests pin node identity
 *   - locale switch re-translating the whole panel
 *   - disabledFeatures filtering out both the tile and profile auto-enablement
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { openPanel, settingStatus } from '../src/panel/panel.js';
import { SHEET_QUERY } from '../src/panel/drag.js';
import { resolveConfig, type ResolvedConfig } from '../src/config.js';
import { loadState, saveState } from '../src/state.js';
import { createDefaultState } from '../src/shared/state.js';
import { applyState } from '../src/features/apply.js';
import { ttsActive, ttsStop } from '../src/features/tts.js';
import { onWidgetEvent } from '../src/util/events.js';
import { stubSpeech, type SpeechStub } from './speech-stub.js';
import { preloadPacks } from './packs.js';
import { t } from '../src/i18n/index.js';
import type { Locale, WidgetConfig, WidgetState } from '../src/types/index.js';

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

// Locale behaviour with every pack in memory; the loading is locale-packs.test.ts.
preloadPacks();

const STORAGE = 'aw-panel-test';

function buildConfig(overrides: WidgetConfig = {}): ResolvedConfig {
  return resolveConfig({ storageKey: STORAGE, ...overrides }, 'en-US');
}

const core = (): NonNullable<Window['AccessibilityWidgetCore']> => window.AccessibilityWidgetCore!;

/** The open panel as a test sees it. */
interface Mounted {
  root: HTMLDivElement;
  /** Close it, as AccessibilityWidget.close() does. */
  destroy(): void;
  /** Switch its language, as AccessibilityWidget.setLocale() does. */
  setLocale(locale: Locale): void;
}

/**
 * Open the panel through the core in `locale`, with `state` stored and
 * `cfgOverride` as the host config. `onClose` and `onStateChange` record
 * the core's close and stateChange events (the latter with the state).
 */
function mount(
  state?: WidgetState,
  cfgOverride?: WidgetConfig,
  locale: Locale = 'en',
): {
  handle: Mounted;
  onClose: ReturnType<typeof vi.fn>;
  onStateChange: ReturnType<typeof vi.fn>;
} {
  const onClose = vi.fn();
  const onStateChange = vi.fn();
  if (state) saveState(STORAGE, state);
  window.AccessibilityWidgetConfig = { storageKey: STORAGE, ...cfgOverride };
  const offs = [
    onWidgetEvent('close', () => onClose()),
    onWidgetEvent('stateChange', ({ state }) => onStateChange(state)),
  ];
  core().open({ locale });
  const handle: Mounted = {
    root: ui().getElementById('aw-panel') as HTMLDivElement,
    destroy: () => {
      core().close();
      for (const off of offs) off();
    },
    setLocale: (next) => void core().setLocale(next),
  };
  return { handle, onClose, onStateChange };
}

let mounted: Mounted | null = null;

beforeEach(() => {
  document.body.replaceChildren();
  // A fresh shadow root for the widget, handed over as the loader does (PLAT-04).
  core().mount(makeUi());
  localStorage.clear();
});

afterEach(() => {
  mounted?.destroy();
  mounted = null;
  // Whatever a test switched on stays on the page after the panel closed.
  applyState(createDefaultState());
});

describe('openPanel — DOM output', () => {
  it('attaches a labelled dialog to document.body', () => {
    mounted = mount().handle;
    const root = ui().querySelector('[data-aw-panel]');
    expect(root).not.toBeNull();
    expect(root?.getAttribute('role')).toBe('dialog');
    // Non-modal (PLAT-06): the page stays usable while it is open.
    expect(root?.hasAttribute('aria-modal')).toBe(false);
    expect(root?.getAttribute('lang')).toBe('en');
  });

  it('uses dir=rtl for RTL locales', () => {
    mounted = mount(undefined, {}, 'ar').handle;
    expect(ui().querySelector('[data-aw-panel]')?.getAttribute('dir')).toBe('rtl');
  });

  // FEAT-04: named for what they do since 2.0, which also removed "blind"
  // (left out of the panel since 1.6).
  it('renders a button per profile, labelled by what it does', () => {
    mounted = mount().handle;
    const buttons = Array.from(ui().querySelectorAll('[data-profile]'));
    expect(buttons.map((b) => [b.getAttribute('data-profile'), b.textContent])).toEqual([
      ['easierToSee', 'Easier to see'],
      ['easierToOperate', 'Easier to operate'],
      ['easierToRead', 'Easier to read'],
      ['reduceMotion', 'Reduce motion'],
      ['fewerDistractions', 'Fewer distractions'],
    ]);
  });

  // FEAT-04: a preset says what it switches on, in the panel's language.
  it('describes each profile by the settings it switches on', () => {
    const { handle } = mount(undefined, { disabledFeatures: ['bigCursor'] });
    mounted = handle;
    const title = (id: string): string | null | undefined =>
      ui().querySelector(`[data-profile="${id}"]`)?.getAttribute('title');
    expect(title('easierToSee')).toBe('Font size, Contrast, Highlight links, Thick focus ring');
    // A feature the host disabled is not named: the preset skips it.
    expect(title('easierToOperate')).toBe('Thick focus ring, Pause animations');
    expect(title('easierToRead')).toBe('Readable font, Line height, Letter spacing, Reading guide');
    handle.setLocale('de');
    expect(title('reduceMotion')).toBe('Animationen pausieren, Graustufen');
  });

  it('labels the profiles in German', () => {
    mounted = mount(undefined, undefined, 'de').handle;
    expect(Array.from(ui().querySelectorAll('[data-profile]'), (b) => b.textContent)).toEqual([
      'Besser sehen',
      'Leichter bedienen',
      'Besser lesen',
      'Weniger Bewegung',
      'Weniger Ablenkung',
    ]);
  });

  it('leaves out a profile whose features the host all disabled', () => {
    mounted = mount(undefined, { disabledFeatures: ['pauseAnimations', 'grayscale'] }).handle;
    expect(ui().querySelector('[data-profile="reduceMotion"]')).toBeNull();
    // A profile that keeps one of its features is still offered.
    expect(ui().querySelector('[data-profile="easierToOperate"]')).not.toBeNull();
  });

  it('has no profile section when no profile has a feature left', () => {
    mounted = mount(undefined, {
      disabledFeatures: [
        'fontSize',
        'contrast',
        'highlightLinks',
        'focusOutline',
        'bigCursor',
        'pauseAnimations',
        'dyslexiaFont',
        'lineHeight',
        'letterSpacing',
        'readingGuide',
        'grayscale',
        'readingMask',
      ],
    }).handle;
    expect(ui().querySelector('.aw-profile-grid [data-profile]')).toBeNull();
    expect(ui().querySelector('details.aw-collapsible')).toBeNull();
  });

  // A11Y-13: no landmarks leak into the host page; the heading names the dialog.
  it('adds no landmark elements and keeps the title heading', () => {
    mounted = mount().handle;
    const root = mounted.root;
    expect(root.querySelector('header, footer, nav, aside, main, section, form')).toBeNull();
    const title = ui().getElementById(root.getAttribute('aria-labelledby')!);
    expect(title?.tagName).toBe('H2');
    expect(title?.textContent).toBe('Accessibility');
  });

  // A11Y-13 (WCAG 3.1.2): every language name is marked up in its language.
  it('marks each language option with its own lang', () => {
    mounted = mount().handle;
    const options = Array.from(ui().querySelectorAll<HTMLOptionElement>('select.aw-lang option'));
    expect(options.length).toBeGreaterThan(20);
    for (const option of options) expect(option.lang).toBe(option.value);
    expect(ui().querySelector('option[value="fr"]')?.textContent).toBe('Français');
  });

  it('hides features listed in config.disabledFeatures', () => {
    mounted = mount(undefined, { disabledFeatures: ['tts', 'readingGuide'] }).handle;
    expect(ui().querySelector('[data-feature="tts"]')).toBeNull();
    expect(ui().querySelector('[data-feature="readingGuide"]')).toBeNull();
    expect(ui().querySelector('[data-feature="fontSize"]')).not.toBeNull();
  });
});

describe('feature toggling', () => {
  it('clicking a boolean feature toggles is-on and persists', () => {
    const { handle, onStateChange } = mount();
    mounted = handle;
    const btn = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    btn.click();
    // Updated in place: the clicked button itself carries the new state.
    expect(ui().querySelector('[data-feature="grayscale"]')).toBe(btn);
    expect(btn.classList.contains('is-on')).toBe(true);
    expect(btn.getAttribute('aria-checked')).toBe('true');
    expect(btn.querySelector('.aw-feat-badge')?.textContent).toBe('On');
    expect(loadState(STORAGE).features.grayscale).toBe(true);
    expect(onStateChange).toHaveBeenCalled();
  });

  it('names a switch by its visible label only', () => {
    mounted = mount().handle;
    const btn = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    expect(btn.getAttribute('role')).toBe('switch');
    expect(btn.hasAttribute('aria-label')).toBe(false);
    const label = ui().getElementById(btn.getAttribute('aria-labelledby')!);
    expect(label?.textContent).toBe('Grayscale');
    expect(btn.contains(label)).toBe(true);
  });

  it('the focused control keeps focus as the same DOM node after a toggle', () => {
    const { handle } = mount();
    mounted = handle;
    const btn = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    btn.focus();
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus');
    btn.click();
    expect(activeEl()).toBe(btn);
    expect(btn.isConnected).toBe(true);
    // Nothing had to move focus back: no restore step exists any more.
    expect(focusSpy).not.toHaveBeenCalled();
    focusSpy.mockRestore();
  });

  it('leaves the panel scrollTop unchanged on toggle', () => {
    const { handle } = mount();
    mounted = handle;
    const root = handle.root;
    const btn = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    root.scrollTop = 120;
    btn.focus();
    btn.click();
    btn.click();
    expect(root.scrollTop).toBe(120);
  });

  it('updates in place: every panel node survives toggles, profiles, XL and reset', () => {
    const { handle } = mount();
    mounted = handle;
    const before = Array.from(handle.root.querySelectorAll('*'));
    const click = (sel: string): void => ui().querySelector<HTMLElement>(sel)!.click();
    click('[data-feature="grayscale"]');
    click('[data-feature="contrast"] [data-v="dark"]');
    click('[data-feature="fontSize"] [data-v="1"]');
    click('[data-profile="easierToOperate"]');
    click('[data-aw-action="oversized"]');
    click('[data-aw-action="reset"]');
    const after = Array.from(handle.root.querySelectorAll('*'));
    expect(after.length).toBe(before.length);
    expect(after.every((node, i) => node === before[i])).toBe(true);
  });

  it('keeps a collapsed profiles section collapsed across toggles', () => {
    const { handle } = mount();
    mounted = handle;
    const details = handle.root.querySelector<HTMLDetailsElement>('details.aw-collapsible')!;
    expect(details.open).toBe(true);
    details.open = false;
    ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!.click();
    expect(handle.root.querySelector<HTMLDetailsElement>('details.aw-collapsible')?.open).toBe(
      false,
    );
  });
});

// A11Y-04: multi-level features are steppers, not sliders that ignored
// arrow keys and wrapped from the top step back to "off".
describe('stepper (font size, line height, letter spacing)', () => {
  const T = t('en');
  const tile = (): HTMLElement => ui().querySelector<HTMLElement>('[data-feature="fontSize"]')!;
  const down = (): HTMLButtonElement => tile().querySelector<HTMLButtonElement>('[data-v="-1"]')!;
  const up = (): HTMLButtonElement => tile().querySelector<HTMLButtonElement>('[data-v="1"]')!;
  const value = (): string | null | undefined =>
    tile().querySelector('.aw-feat-badge')?.textContent;

  it('is a labelled group of decrease, value and increase', () => {
    mounted = mount().handle;
    expect(tile().tagName).toBe('DIV');
    expect(tile().getAttribute('role')).toBe('group');
    expect(ui().getElementById(tile().getAttribute('aria-labelledby')!)?.textContent).toBe(
      T.features.fontSize,
    );
    expect(down().getAttribute('aria-label')).toBe(T.aria.decrease);
    expect(up().getAttribute('aria-label')).toBe(T.aria.increase);
    // Both buttons are described by the visible value, which is no live region.
    const valueEl = ui().getElementById(up().getAttribute('aria-describedby')!)!;
    expect(valueEl.textContent).toBe(T.values.off);
    expect(down().getAttribute('aria-describedby')).toBe(valueEl.id);
    expect(valueEl.closest('[aria-live]')).toBeNull();
    expect(ui().querySelectorAll('[role="slider"]').length).toBe(0);
  });

  it('steps up to the top level and stops there, no wrap-around', () => {
    mounted = mount().handle;
    expect(down().getAttribute('aria-disabled')).toBe('true');
    expect(up().getAttribute('aria-disabled')).toBe('false');
    up().click();
    expect(value()).toBe('1.2');
    expect(tile().classList.contains('is-on')).toBe(true);
    expect(tile().querySelectorAll('.aw-stage-dot.is-filled').length).toBe(2);
    expect(loadState(STORAGE)).toMatchObject({ fontSizeLevel: 1.2, features: { fontSize: true } });
    up().click();
    up().click();
    expect(value()).toBe('1.6');
    expect(up().getAttribute('aria-disabled')).toBe('true');
    up().click();
    expect(value()).toBe('1.6');
    expect(loadState(STORAGE).fontSizeLevel).toBe(1.6);
  });

  // FEAT-14: saturation steps down to lower and up to higher, off between.
  it('steps saturation both ways from off in the middle', () => {
    mounted = mount().handle;
    const sat = (): HTMLElement => ui().querySelector<HTMLElement>('[data-feature="saturation"]')!;
    const btn = (v: string): HTMLButtonElement =>
      sat().querySelector<HTMLButtonElement>(`[data-v="${v}"]`)!;
    const badge = (): string | null | undefined =>
      sat().querySelector('.aw-feat-badge')?.textContent;
    const filled = (): number[] =>
      Array.from(sat().querySelectorAll('.aw-stage-dot'), (d, i) =>
        d.classList.contains('is-filled') ? i : -1,
      ).filter((i) => i >= 0);
    expect(badge()).toBe(T.values.off);
    expect(btn('-1').getAttribute('aria-disabled')).toBe('false');
    expect(btn('1').getAttribute('aria-disabled')).toBe('false');
    expect(filled()).toEqual([]);

    btn('-1').click();
    expect(badge()).toBe('0.5');
    expect(btn('-1').getAttribute('aria-disabled')).toBe('true');
    expect(filled()).toEqual([0, 1]);
    expect(loadState(STORAGE)).toMatchObject({
      saturationLevel: 0.5,
      features: { saturation: true },
    });

    btn('1').click();
    expect(badge()).toBe(T.values.off);
    expect(loadState(STORAGE)).toMatchObject({
      saturationLevel: 1,
      features: { saturation: false },
    });
    btn('1').click();
    expect(badge()).toBe('2');
    expect(btn('1').getAttribute('aria-disabled')).toBe('true');
    expect(filled()).toEqual([1, 2]);
    expect(sat().classList.contains('is-on')).toBe(true);
  });

  it('steps down to off and keeps the buttons focusable at the ends', () => {
    const seed = { ...createDefaultState(), fontSizeLevel: 1.2 };
    seed.features = { ...seed.features, fontSize: true };
    mounted = mount(seed).handle;
    const button = down();
    button.focus();
    button.click();
    expect(value()).toBe(T.values.off);
    expect(tile().classList.contains('is-on')).toBe(false);
    expect(loadState(STORAGE)).toMatchObject({ fontSizeLevel: 1, features: { fontSize: false } });
    // aria-disabled, not disabled: focus stays on the button at the end.
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false);
    expect(activeEl()).toBe(button);
    button.click();
    expect(loadState(STORAGE).fontSizeLevel).toBe(1);
  });

  it('announces the feature with its new value', () => {
    vi.useFakeTimers();
    try {
      mounted = mount().handle;
      ui().querySelector<HTMLButtonElement>('[data-feature="lineHeight"] [data-v="1"]')!.click();
      vi.advanceTimersByTime(150);
      expect(ui().querySelector('.aw-live')?.textContent).toBe(`${T.features.lineHeight}: 1.8`);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores a click on the tile outside its buttons', () => {
    const { handle, onStateChange } = mount();
    mounted = handle;
    tile().querySelector<HTMLElement>('.aw-feat-label')!.click();
    tile().click();
    expect(onStateChange).not.toHaveBeenCalled();
  });
});

// A11Y-04: contrast modes are mutually exclusive, so they are a radiogroup
// with the APG keyboard model (roving tabindex, arrows select and wrap).
describe('contrast radiogroup', () => {
  const T = t('en');
  const radios = (): HTMLButtonElement[] =>
    Array.from(
      ui().querySelectorAll<HTMLButtonElement>('[data-feature="contrast"] [role="radio"]'),
    );
  const checked = (): string[] =>
    radios()
      .filter((r) => r.getAttribute('aria-checked') === 'true')
      .map((r) => r.getAttribute('data-v')!);
  const key = (target: Element, k: string, init: KeyboardEventInit = {}): void => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...init }));
  };

  it('is a labelled radiogroup of the four modes, one checked and tabbable', () => {
    mounted = mount().handle;
    const group = ui().querySelector('[data-feature="contrast"]')!;
    expect(group.getAttribute('role')).toBe('radiogroup');
    expect(ui().getElementById(group.getAttribute('aria-labelledby')!)?.textContent).toBe(
      T.features.contrast,
    );
    expect(radios().map((r) => r.textContent)).toEqual([
      T.contrastLabels.off,
      T.contrastLabels.high,
      T.contrastLabels.dark,
      T.contrastLabels.invert,
    ]);
    expect(checked()).toEqual(['off']);
    expect(radios().map((r) => r.tabIndex)).toEqual([0, -1, -1, -1]);
  });

  it('a click selects exactly one mode', () => {
    mounted = mount().handle;
    radios()[2]!.click();
    expect(checked()).toEqual(['dark']);
    expect(radios().map((r) => r.tabIndex)).toEqual([-1, -1, 0, -1]);
    expect(loadState(STORAGE)).toMatchObject({
      contrastMode: 'dark',
      features: { contrast: true },
    });
    radios()[0]!.click();
    expect(loadState(STORAGE)).toMatchObject({
      contrastMode: 'off',
      features: { contrast: false },
    });
  });

  it('arrow keys move focus and selection, wrapping at both ends', () => {
    mounted = mount().handle;
    const [off, high, , invert] = radios();
    off!.focus();
    key(off!, 'ArrowRight');
    expect(activeEl()).toBe(high);
    expect(checked()).toEqual(['high']);
    key(high!, 'ArrowUp');
    key(off!, 'ArrowLeft');
    expect(activeEl()).toBe(invert);
    expect(checked()).toEqual(['invert']);
    key(invert!, 'ArrowDown');
    expect(activeEl()).toBe(off);
    expect(checked()).toEqual(['off']);
  });

  it('mirrors left and right in a right-to-left panel', () => {
    const { handle } = mount(undefined, {}, 'en');
    mounted = handle;
    handle.setLocale('ar');
    const [off, high, , invert] = radios();
    off!.focus();
    key(off!, 'ArrowLeft');
    expect(checked()).toEqual(['high']);
    key(high!, 'ArrowRight');
    key(off!, 'ArrowRight');
    expect(checked()).toEqual(['invert']);
    expect(activeEl()).toBe(invert);
  });

  it('leaves modified arrows (panel move) and other keys alone', () => {
    mounted = mount().handle;
    const [off] = radios();
    off!.focus();
    key(off!, 'ArrowRight', { ctrlKey: true, shiftKey: true });
    key(off!, 'Home');
    expect(checked()).toEqual(['off']);
    expect(activeEl()).toBe(off);
  });

  it('announces the chosen mode', () => {
    vi.useFakeTimers();
    try {
      mounted = mount().handle;
      radios()[1]!.click();
      vi.advanceTimersByTime(150);
      expect(ui().querySelector('.aw-live')?.textContent).toBe(
        `${T.features.contrast}: ${T.contrastLabels.high}`,
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('status live region (WCAG 4.1.3)', () => {
  // Regression: commit() wrote the message into the live region and then
  // rerender() replaced the whole panel subtree — including that region — so
  // the status text was destroyed before a screen reader could announce it.
  const T = t('en');
  const liveRegions = (root: HTMLElement): NodeListOf<HTMLElement> =>
    root.querySelectorAll<HTMLElement>('.aw-live');
  const clickFeature = (id: string): void =>
    ui().querySelector<HTMLButtonElement>(`[data-feature="${id}"]`)!.click();

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps a single, persistent region that carries the status after a toggle', () => {
    const { handle } = mount();
    mounted = handle;
    const region = liveRegions(handle.root)[0];
    expect(region?.getAttribute('aria-live')).toBe('polite');

    clickFeature('grayscale');
    vi.advanceTimersByTime(150);

    const after = liveRegions(handle.root);
    expect(after.length).toBe(1);
    expect(after[0]).toBe(region);
    expect(after[0]?.textContent).toBe(`${T.features.grayscale}: ${T.values.on}`);
  });

  it('clears the region before each message, so a repeated one is announced again', () => {
    const { handle } = mount();
    mounted = handle;
    clickFeature('grayscale');
    vi.advanceTimersByTime(150);
    const region = liveRegions(handle.root)[0];
    expect(region?.textContent).toBe(`${T.features.grayscale}: ${T.values.on}`);

    clickFeature('grayscale');
    // Cleared synchronously so the identical follow-up text registers as a change.
    expect(region?.textContent).toBe('');
    vi.advanceTimersByTime(150);
    expect(liveRegions(handle.root).length).toBe(1);
    expect(region?.textContent).toBe(`${T.features.grayscale}: ${T.values.off}`);
  });

  it('announces the language name after a locale switch', () => {
    const { handle } = mount(undefined, {}, 'en');
    mounted = handle;
    handle.setLocale('de');
    vi.advanceTimersByTime(150);
    expect(liveRegions(handle.root).length).toBe(1);
    expect(liveRegions(handle.root)[0]?.textContent).toBe('Deutsch');
  });

  it('is removed together with the panel on destroy', () => {
    const { handle } = mount();
    clickFeature('grayscale');
    handle.destroy();
    vi.advanceTimersByTime(150);
    expect(ui().querySelector('.aw-live')).toBeNull();
  });
});

describe('locale switching', () => {
  it('setLocale() re-translates the panel in place', () => {
    const { handle } = mount(undefined, {}, 'en');
    mounted = handle;
    const title = ui().querySelector('#aw-panel-title');
    const grayscale = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    expect(title?.textContent).toBe('Accessibility');
    handle.setLocale('de');
    expect(ui().querySelector('#aw-panel-title')).toBe(title);
    expect(title?.textContent).toBe('Barrierefreiheit');
    expect(ui().querySelector('[data-aw-panel]')?.getAttribute('lang')).toBe('de');
    const de = t('de');
    expect(ui().getElementById(grayscale.getAttribute('aria-labelledby')!)?.textContent).toBe(
      de.features.grayscale,
    );
    expect(
      ui().querySelector('[data-feature="fontSize"] [data-v="1"]')?.getAttribute('aria-label'),
    ).toBe(de.aria.increase);
    expect(ui().querySelector('[data-feature="contrast"] [data-v="dark"]')?.textContent).toBe(
      de.contrastLabels.dark,
    );
    expect(grayscale.querySelector('.aw-feat-badge')?.textContent).toBe(de.values.off);
    expect(ui().querySelector<HTMLSelectElement>('select.aw-lang')?.value).toBe('de');
  });

  // FEAT-10: 26 of the locales showed the English descriptions, without
  // lang markup, inside a panel marked as their language.
  it('describes every tile in the panel language', () => {
    const { handle } = mount(undefined, {}, 'en');
    mounted = handle;
    const descriptions = (): (string | null)[] =>
      Array.from(handle.root.querySelectorAll('.aw-feat-tooltip'), (tip) => tip.textContent);
    const english = descriptions();
    for (const locale of ['fr', 'ja', 'ar', 'lv'] as const) {
      handle.setLocale(locale);
      expect(handle.root.lang).toBe(locale);
      const shown = descriptions();
      expect(shown).toHaveLength(english.length);
      expect(shown.filter((text, i) => text === english[i])).toEqual([]);
      for (const tip of handle.root.querySelectorAll('.aw-feat-tooltip')) {
        // The panel's lang covers it: nothing inside sets another.
        expect(tip.closest('[lang]')).toBe(handle.root);
      }
    }
  });

  it('the language select keeps focus after choosing a language', () => {
    const { handle } = mount(undefined, {}, 'en');
    mounted = handle;
    const select = ui().querySelector<HTMLSelectElement>('select.aw-lang')!;
    select.focus();
    select.value = 'fr';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(activeEl()).toBe(select);
    expect(handle.root.getAttribute('lang')).toBe('fr');
    expect(loadState(STORAGE).locale).toBe('fr');
  });

  it('switches dir for an RTL locale', () => {
    const { handle } = mount(undefined, {}, 'en');
    mounted = handle;
    handle.setLocale('ar');
    expect(handle.root.getAttribute('dir')).toBe('rtl');
  });

  it('setLocale() persists the choice to WidgetState', () => {
    const { handle } = mount(undefined, {}, 'en');
    mounted = handle;
    handle.setLocale('ja');
    expect(loadState(STORAGE).locale).toBe('ja');
  });

  it('setLocale() to the locale in force is a no-op', () => {
    const { handle, onStateChange } = mount(undefined, {}, 'en');
    mounted = handle;
    handle.setLocale('fr');
    const calls = onStateChange.mock.calls.length;
    handle.setLocale('fr');
    expect(onStateChange.mock.calls.length).toBe(calls);
    expect(handle.root.lang).toBe('fr');
  });
});

describe('drag handle', () => {
  it('the header carries the drag-handle attribute immediately', () => {
    mounted = mount().handle;
    expect(ui().querySelector('.aw-header')?.getAttribute('data-aw-drag-handle')).toBe('1');
  });

  it('after a feature toggle, the panel still moves with Ctrl+Shift+Arrow', () => {
    // Bug #1 from the first review: a state change rebuilt the header and
    // dropped the drag handler. The keyboard path proves the listeners live.
    const { handle } = mount();
    mounted = handle;
    ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')?.click();
    expect(handle.root.hasAttribute('data-aw-moved')).toBe(false);
    handle.root.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
      }),
    );
    expect(handle.root.getAttribute('data-aw-moved')).toBe('1');
  });
});

// A11Y-11 (WCAG 2.5.7): a single-pointer alternative to dragging FAB and
// panel, with discoverable move keys and a reset that forgets drag positions.
describe('position control', () => {
  const T = t('en');
  const corner = (c: string): HTMLButtonElement =>
    ui().querySelector<HTMLButtonElement>(`[data-aw-action="position"][data-v="${c}"]`)!;
  const resetPosition = (): HTMLButtonElement =>
    ui().querySelector<HTMLButtonElement>('[data-aw-action="position"]:not([data-v])')!;
  const pressedCorners = (): string[] =>
    Array.from(ui().querySelectorAll('[data-aw-action="position"][aria-pressed="true"]'), (b) =>
      b.getAttribute('data-v')!,
    );
  function installFab(): HTMLButtonElement {
    const fab = document.createElement('button');
    fab.className = 'aw-fab aw-fab--bottom-right';
    fab.setAttribute('data-aw-fab', '1');
    fab.setAttribute('data-aw-fab-pos', 'custom');
    fab.style.setProperty('--aw-fab-x', '300px');
    fab.style.setProperty('--aw-fab-y', '200px');
    // In the widget's shadow root, as the loader renders it (PLAT-04).
    widgetUi()!.appendChild(fab);
    return fab;
  }

  it('is a group of four corners and a reset, labelled and described', () => {
    mounted = mount().handle;
    const group = corner('top-left').parentElement!;
    expect(group.getAttribute('role')).toBe('group');
    expect(ui().getElementById(group.getAttribute('aria-labelledby')!)?.textContent).toBe(
      T.aria.dragHandle,
    );
    expect(ui().getElementById(group.getAttribute('aria-describedby')!)?.textContent).toBe(
      'Ctrl+Shift+←↑→↓',
    );
    expect(Array.from(group.querySelectorAll('button'), (b) => b.textContent)).toEqual([
      T.position['top-left'],
      T.position['top-right'],
      T.position['bottom-left'],
      T.position['bottom-right'],
      T.position.reset,
    ]);
    // The configured corner is the pressed one.
    expect(pressedCorners()).toEqual(['bottom-right']);
    // The drag handle names its keyboard path too.
    expect(mounted.root.querySelector('.aw-header')?.getAttribute('title')).toBe(
      `${T.aria.dragHandle} (Ctrl+Shift+←↑→↓)`,
    );
  });

  it('puts each corner button in its own corner, also right to left', () => {
    // Regression: a right-to-left grid swaps its columns, so "top left"
    // sat in the top-right cell and "top right" in the top-left one.
    mounted = mount().handle;
    const group = corner('top-left').parentElement!;
    const order = (): (string | null)[] =>
      Array.from(group.children, (b) => b.getAttribute('data-v'));
    const ltr = ['top-left', 'top-right', 'bottom-left', 'bottom-right', null];
    expect(order()).toEqual(ltr);
    mounted.setLocale('ar');
    expect(order()).toEqual(['top-right', 'top-left', 'bottom-right', 'bottom-left', null]);
    mounted.setLocale('en');
    expect(order()).toEqual(ltr);
  });

  it('is modal as the full-screen sheet only (A11Y-01)', () => {
    mounted = mount().handle;
    expect(mounted.root.hasAttribute('aria-modal')).toBe(false);
    mounted.destroy();
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === SHEET_QUERY }));
    try {
      mounted = mount().handle;
      expect(mounted.root.getAttribute('aria-modal')).toBe('true');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('names the move keys only when the panel opens as a movable dialog', () => {
    // The full-screen sheet ignores them (drag.ts), so its group must not
    // announce them.
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === SHEET_QUERY }));
    try {
      mounted = mount().handle;
      expect(corner('top-left').parentElement!.hasAttribute('aria-describedby')).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('moves FAB and panel to a corner and persists it', () => {
    vi.useFakeTimers();
    try {
      const fab = installFab();
      saveState(STORAGE, { ...createDefaultState(), fabPosition: { x: 300, y: 200 } });
      mounted = mount(loadState(STORAGE)).handle;
      expect(pressedCorners()).toEqual([]);
      corner('top-left').click();
      expect(fab.className).toBe('aw-fab aw-fab--top-left');
      expect(fab.hasAttribute('data-aw-fab-pos')).toBe(false);
      expect(fab.style.getPropertyValue('--aw-fab-x')).toBe('');
      expect(mounted.root.classList.contains('aw-panel--top-left')).toBe(true);
      expect(mounted.root.classList.contains('aw-panel--bottom-right')).toBe(false);
      const stored = loadState(STORAGE);
      expect(stored.fabCorner).toBe('top-left');
      expect(stored.fabPosition).toBeUndefined();
      expect(pressedCorners()).toEqual(['top-left']);
      vi.advanceTimersByTime(150);
      expect(ui().querySelector('.aw-live')?.textContent).toBe(
        `${T.aria.dragHandle}: ${T.position['top-left']}`,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('forgets the dragged panel position', () => {
    localStorage.setItem(`${STORAGE}-pos`, JSON.stringify({ x: 40, y: 50 }));
    mounted = mount().handle;
    expect(mounted.root.getAttribute('data-aw-moved')).toBe('1');
    corner('bottom-left').click();
    expect(mounted.root.hasAttribute('data-aw-moved')).toBe(false);
    expect(mounted.root.style.left).toBe('');
    expect(localStorage.getItem(`${STORAGE}-pos`)).toBeNull();
  });

  it('reset position returns to the configured corner', () => {
    const fab = installFab();
    mounted = mount(undefined, { position: 'top-right' }).handle;
    corner('bottom-left').click();
    localStorage.setItem(`${STORAGE}-pos`, JSON.stringify({ x: 40, y: 50 }));
    resetPosition().click();
    expect(fab.className).toBe('aw-fab aw-fab--top-right');
    expect(mounted.root.classList.contains('aw-panel--top-right')).toBe(true);
    expect('fabCorner' in loadState(STORAGE)).toBe(false);
    expect(localStorage.getItem(`${STORAGE}-pos`)).toBeNull();
    expect(pressedCorners()).toEqual(['top-right']);
  });

  it('opens next to a chosen corner', () => {
    mounted = mount({ ...createDefaultState(), fabCorner: 'top-left' }).handle;
    expect(mounted.root.classList.contains('aw-panel--top-left')).toBe(true);
    expect(pressedCorners()).toEqual(['top-left']);
  });

  it('follows an API reset that drops the chosen corner', () => {
    const fab = installFab();
    mounted = mount().handle;
    corner('top-right').click();
    core().reset();
    expect(fab.className).toBe('aw-fab aw-fab--bottom-right');
    expect(mounted.root.classList.contains('aw-panel--bottom-right')).toBe(true);
  });

  it('reset all settings also forgets corner and panel position', () => {
    const fab = installFab();
    mounted = mount().handle;
    corner('top-left').click();
    localStorage.setItem(`${STORAGE}-pos`, JSON.stringify({ x: 40, y: 50 }));
    ui().querySelector<HTMLButtonElement>('[data-aw-action="reset"]')!.click();
    expect(fab.className).toBe('aw-fab aw-fab--bottom-right');
    expect('fabCorner' in loadState(STORAGE)).toBe(false);
    expect(localStorage.getItem(`${STORAGE}-pos`)).toBeNull();
  });
});

describe('reset button', () => {
  it('clears all features + cycle levels + locale and announces', () => {
    const seed: WidgetState = {
      ...createDefaultState(),
      features: {
        ...createDefaultState().features,
        grayscale: true,
        bigCursor: true,
        fontSize: true,
        contrast: true,
      },
      fontSizeLevel: 1.4,
      contrastMode: 'high',
      locale: 'ja',
    };
    saveState(STORAGE, seed);
    mounted = mount(seed).handle;

    const grayscale = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    const checkedMode = (): string | null | undefined =>
      ui().querySelector('[role="radio"][aria-checked="true"]')?.getAttribute('data-v');
    expect(grayscale.getAttribute('aria-checked')).toBe('true');
    expect(checkedMode()).toBe('high');

    ui().querySelector<HTMLButtonElement>('[data-aw-action="reset"]')?.click();
    const stored = loadState(STORAGE);
    expect(stored.features.grayscale).toBe(false);
    expect(stored.features.bigCursor).toBe(false);
    expect(stored.contrastMode).toBe('off');
    expect(stored.fontSizeLevel).toBe(1);
    expect(grayscale.getAttribute('aria-checked')).toBe('false');
    expect(grayscale.classList.contains('is-on')).toBe(false);
    expect(checkedMode()).toBe('off');
  });
});

describe('close button', () => {
  it('invokes the onClose callback', () => {
    const { handle, onClose } = mount();
    mounted = handle;
    ui().querySelector<HTMLButtonElement>('[data-aw-action="close"]')?.click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Escape also fires onClose', () => {
    const { handle, onClose } = mount();
    mounted = handle;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

// PLAT-06: a non-modal dialog, a manual popover where the browser has the
// API (jsdom has not: stubbed here, real in test/browser/).
describe('non-modal panel', () => {
  const escape = (target: EventTarget, init: KeyboardEventInit = {}): boolean =>
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init }),
    );

  /** The FAB the loader renders, and a page control after it. */
  function installPage(): { fab: HTMLButtonElement; input: HTMLInputElement } {
    const fab = document.createElement('button');
    fab.setAttribute('data-aw-fab', '1');
    const input = document.createElement('input');
    // The FAB in the widget's shadow root, as the loader renders it (PLAT-04).
    widgetUi()!.append(fab);
    document.body.prepend(input);
    return { fab, input };
  }

  describe('with the popover API', () => {
    const showPopover = vi.fn();
    beforeEach(() => {
      showPopover.mockClear();
      HTMLElement.prototype.showPopover = showPopover;
    });
    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
    });

    it('is a manual popover right after the FAB, shown with it as source', () => {
      const { fab } = installPage();
      mounted = mount().handle;
      const { root } = mounted;
      expect(root.getAttribute('popover')).toBe('manual');
      expect(root.previousElementSibling).toBe(fab);
      expect(showPopover).toHaveBeenCalledTimes(1);
      expect(showPopover.mock.contexts[0]).toBe(root);
      expect(showPopover).toHaveBeenCalledWith({ source: fab });
    });

    it('has no source and goes to the end of the shadow root without a FAB', () => {
      widgetUi()!.append(document.createElement('div'));
      mounted = mount().handle;
      expect(widgetUi()!.lastElementChild).toBe(mounted.root);
      expect(showPopover).toHaveBeenCalledWith(undefined);
    });

    it('closes properly when something else hides it', () => {
      installPage();
      const { handle, onClose } = mount();
      mounted = handle;
      const toggle = (newState: string): void => {
        handle.root.dispatchEvent(Object.assign(new Event('toggle'), { newState }));
      };
      toggle('open');
      expect(onClose).not.toHaveBeenCalled();
      toggle('closed');
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('is a plain fixed dialog after the FAB without the popover API', () => {
    const { fab } = installPage();
    mounted = mount().handle;
    expect(mounted.root.hasAttribute('popover')).toBe(false);
    expect(mounted.root.previousElementSibling).toBe(fab);
  });

  it('Escape with focus on the page closes it and leaves focus there', () => {
    const { input } = installPage();
    const { handle, onClose } = mount();
    mounted = handle;
    input.focus();
    escape(input);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(activeEl()).toBe(input);
  });

  it('Escape on the page closes the structure view too, not only the view', () => {
    const { input } = installPage();
    const { handle, onClose } = mount();
    mounted = handle;
    handle.root.querySelector<HTMLElement>('[data-feature="structureNav"]')!.click();
    input.focus();
    escape(input);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaves an Escape that a page control handled to the page', () => {
    const { input } = installPage();
    const { handle, onClose } = mount();
    mounted = handle;
    input.addEventListener('keydown', (e) => e.preventDefault());
    input.focus();
    escape(input);
    expect(onClose).not.toHaveBeenCalled();
  });
});

// A11Y-06 (WCAG 1.4.13): Escape dismisses an open tooltip before the panel.
describe('tooltip dismissal', () => {
  const escape = (): boolean =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  const wrapOf = (id: string): HTMLElement =>
    ui().querySelector<HTMLElement>(`[data-feature="${id}"]`)!.closest('.aw-feat-wrap')!;

  it('the first Escape hides the focused tile tooltip, the second closes', () => {
    const { handle, onClose } = mount();
    mounted = handle;
    const tile = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    tile.focus();
    escape();
    expect(wrapOf('grayscale').classList.contains('is-tip-off')).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    expect(activeEl()).toBe(tile);
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the tooltip again once focus enters the tile anew', () => {
    const { handle } = mount();
    mounted = handle;
    const tile = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    const other = ui().querySelector<HTMLButtonElement>('[data-feature="invertColors"]')!;
    tile.focus();
    escape();
    other.focus();
    expect(wrapOf('grayscale').classList.contains('is-tip-off')).toBe(true);
    tile.focus();
    expect(wrapOf('grayscale').classList.contains('is-tip-off')).toBe(false);
  });

  it('keeps a dismissed tooltip hidden while the pointer moves within its tile', () => {
    const { handle } = mount();
    mounted = handle;
    const tile = ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!;
    const tip = wrapOf('grayscale').querySelector('.aw-feat-tooltip')!;
    tile.focus();
    escape();
    tip.dispatchEvent(new MouseEvent('pointerover', { bubbles: true, relatedTarget: tile }));
    expect(wrapOf('grayscale').classList.contains('is-tip-off')).toBe(true);
    tile.dispatchEvent(new MouseEvent('pointerover', { bubbles: true, relatedTarget: null }));
    expect(wrapOf('grayscale').classList.contains('is-tip-off')).toBe(false);
  });

  it('closes at once in XL mode, where descriptions are text', () => {
    const { handle, onClose } = mount({ ...createDefaultState(), oversized: true });
    mounted = handle;
    ui().querySelector<HTMLButtonElement>('[data-feature="grayscale"]')!.focus();
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('oversized toggle', () => {
  it('applies the aw-panel--xl class and persists', () => {
    const { handle } = mount();
    mounted = handle;
    const btn = ui().querySelector<HTMLButtonElement>('[data-aw-action="oversized"]');
    btn?.click();
    expect(ui().querySelector('[data-aw-panel]')?.classList.contains('aw-panel--xl')).toBe(true);
    expect(loadState(STORAGE).oversized).toBe(true);
  });
});

// A11Y-13: a profile button says whether its settings are in force.
describe('profile pressed state', () => {
  const pressed = (): string[] =>
    Array.from(ui().querySelectorAll('[data-profile][aria-pressed="true"]')).map((b) =>
      b.getAttribute('data-profile')!,
    );
  const click = (sel: string): void => ui().querySelector<HTMLElement>(sel)!.click();

  it('starts unpressed and follows profiles, toggles and API changes', () => {
    const { handle } = mount();
    mounted = handle;
    expect(ui().querySelectorAll('[data-profile][aria-pressed="false"]').length).toBe(5);

    click('[data-profile="easierToSee"]');
    expect(pressed()).toEqual(['easierToSee']);
    // "Easier to operate" adds pause animations; "easier to see" stays in force.
    click('[data-profile="easierToOperate"]');
    expect(pressed()).toEqual(['easierToSee', 'easierToOperate']);
    // One of its settings switched off: no longer applied.
    click('[data-feature="highlightLinks"]');
    expect(pressed()).toEqual(['easierToOperate']);
    // A changed level counts too.
    click('[data-profile="easierToRead"]');
    expect(pressed()).toContain('easierToRead');
    click('[data-feature="lineHeight"] [data-v="1"]');
    expect(pressed()).not.toContain('easierToRead');

    // Settings another tab stored.
    const other = { ...createDefaultState() };
    other.features = { ...other.features, pauseAnimations: true, grayscale: true };
    saveState(STORAGE, other);
    core().sync();
    expect(pressed()).toEqual(['reduceMotion']);
  });

  it('counts a profile as applied when only host-disabled features are missing', () => {
    const { handle } = mount(undefined, { disabledFeatures: ['fontSize'] });
    mounted = handle;
    click('[data-profile="easierToSee"]');
    expect(pressed()).toEqual(['easierToSee']);
  });
});

// FEAT-04: a profile button is a toggle that takes back exactly its change.
describe('profile toggle', () => {
  const T = t('en');
  const profile = (id: string): HTMLButtonElement =>
    ui().querySelector<HTMLButtonElement>(`[data-profile="${id}"]`)!;
  const seed = (): WidgetState => ({
    ...createDefaultState(),
    features: { ...createDefaultState().features, grayscale: true, fontSize: true },
    fontSizeLevel: 1.2,
  });

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('a second press restores the settings from before the first', () => {
    saveState(STORAGE, seed());
    mounted = mount(seed()).handle;
    profile('easierToSee').click();
    expect(profile('easierToSee').getAttribute('aria-pressed')).toBe('true');
    expect(loadState(STORAGE).contrastMode).toBe('high');

    profile('easierToSee').click();
    const stored = loadState(STORAGE);
    expect(profile('easierToSee').getAttribute('aria-pressed')).toBe('false');
    expect(stored.features).toEqual(seed().features);
    expect(stored.fontSizeLevel).toBe(1.2);
    expect(stored.contrastMode).toBe('off');
    expect(stored.profileUndo?.easierToSee).toBeUndefined();
    vi.advanceTimersByTime(150);
    expect(ui().querySelector('.aw-live')?.textContent).toBe(
      `${T.profiles.easierToSee}: ${T.values.off}`,
    );
  });

  it('remembers what to restore across a reload', () => {
    mounted = mount(seed()).handle;
    profile('fewerDistractions').click();
    mounted.destroy();
    mounted = mount(loadState(STORAGE)).handle;
    expect(profile('fewerDistractions').getAttribute('aria-pressed')).toBe('true');
    profile('fewerDistractions').click();
    const stored = loadState(STORAGE);
    expect(stored.features.readingMask).toBe(false);
    expect(stored.features.grayscale).toBe(true);
  });

  it('keeps what another pressed profile needs', () => {
    mounted = mount().handle;
    profile('easierToSee').click();
    profile('easierToOperate').click();
    profile('easierToSee').click();
    expect(profile('easierToOperate').getAttribute('aria-pressed')).toBe('true');
    expect(profile('easierToSee').getAttribute('aria-pressed')).toBe('false');
    expect(loadState(STORAGE).features.bigCursor).toBe(true);
    expect(loadState(STORAGE).features.highlightLinks).toBe(false);
  });
});

describe('profile auto-application', () => {
  it('clicking a profile button flips the correct feature set', () => {
    const { handle } = mount();
    mounted = handle;
    ui().querySelector<HTMLButtonElement>('[data-profile="easierToSee"]')?.click();
    const stored = loadState(STORAGE);
    expect(stored.features.fontSize).toBe(true);
    expect(stored.features.contrast).toBe(true);
  });

  it('keeps XL mode and the chosen locale when a profile is applied', () => {
    // Regression: the profile result dropped `oversized` and `locale`, so the
    // XL switch flipped off and the language choice was lost on reload.
    const seed: WidgetState = { ...createDefaultState(), oversized: true, locale: 'en' };
    saveState(STORAGE, seed);
    mounted = mount(seed).handle;
    ui().querySelector<HTMLButtonElement>('[data-profile="easierToOperate"]')?.click();

    const stored = loadState(STORAGE);
    expect(stored.features.bigCursor).toBe(true);
    expect(stored.oversized).toBe(true);
    expect(stored.locale).toBe('en');
    expect(ui().querySelector('[data-aw-action="oversized"]')?.getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(ui().querySelector('[data-aw-panel]')?.classList.contains('aw-panel--xl')).toBe(true);
  });

  it('refuses to enable features that the host has disabled, even via a profile', () => {
    const { handle } = mount(undefined, { disabledFeatures: ['fontSize'] });
    mounted = handle;
    ui().querySelector<HTMLButtonElement>('[data-profile="easierToSee"]')?.click();
    expect(loadState(STORAGE).features.fontSize).toBe(false);
  });
});

describe('footer: disclaimer + powered-by', () => {
  it('renders no disclaimer paragraph when config.disclaimer is unset', () => {
    mounted = mount().handle;
    expect(ui().querySelector('.aw-disclaimer')).toBeNull();
  });

  it('renders the host-supplied disclaimer as plain text (no HTML injection)', () => {
    mounted = mount(undefined, { disclaimer: 'Feedback an a11y@example.com' }).handle;
    const p = ui().querySelector<HTMLParagraphElement>('.aw-disclaimer');
    expect(p?.textContent).toBe('Feedback an a11y@example.com');
  });

  it('does NOT render HTML inside disclaimer — tags appear as literal text', () => {
    mounted = mount(undefined, { disclaimer: '<script>alert(1)</script>' }).handle;
    const p = ui().querySelector<HTMLParagraphElement>('.aw-disclaimer');
    expect(p?.querySelector('script')).toBeNull();
    expect(p?.textContent).toBe('<script>alert(1)</script>');
  });

  it('shows the powered-by line by default, linking to the product page', () => {
    mounted = mount().handle;
    const p = ui().querySelector<HTMLParagraphElement>('.aw-poweredby');
    expect(p).not.toBeNull();
    const a = p?.querySelector<HTMLAnchorElement>('a');
    expect(a?.getAttribute('href')).toBe('https://accessibility.widget.professional-hosting.com');
    expect(a?.getAttribute('target')).toBe('_blank');
    expect(a?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a?.textContent).toBe('BAUER GROUP Accessibility-Widget');
  });

  it('uses the localised connector phrase ("Powered by" in en, "Bereitgestellt von" in de)', () => {
    mounted = mount(undefined, {}, 'en').handle;
    expect(ui().querySelector('.aw-poweredby')?.textContent).toContain('Powered by');
    mounted.destroy();
    mounted = mount(undefined, {}, 'de').handle;
    expect(ui().querySelector('.aw-poweredby')?.textContent).toContain('Bereitgestellt von');
  });

  it('hides the powered-by line when config.hidePoweredBy=true (white-label)', () => {
    mounted = mount(undefined, { hidePoweredBy: true }).handle;
    expect(ui().querySelector('.aw-poweredby')).toBeNull();
  });
});

describe('accessibility statement link (statementUrl)', () => {
  function mountWithStatement(statementUrl?: string): Mounted {
    const handle = openPanel({
      ui: widgetUi()!,
      config: buildConfig(),
      locale: 'en',
      state: createDefaultState(),
      statementUrl,
      dispatch: () => {},
    });
    return { ...handle, setLocale: () => {} };
  }

  it('renders no link when statementUrl is omitted', () => {
    mounted = mountWithStatement();
    expect(ui().querySelector('.aw-footer-link')).toBeNull();
  });

  it('renders a relative URL as same-tab link — no target attribute', () => {
    mounted = mountWithStatement('/barrierefreiheit.html');
    const link = ui().querySelector<HTMLAnchorElement>('.aw-footer-link');
    expect(link?.getAttribute('href')).toBe('/barrierefreiheit.html');
    expect(link?.hasAttribute('target')).toBe(false);
    expect(link?.hasAttribute('rel')).toBe(false);
  });

  it('renders an absolute https URL with target=_blank + rel=noopener noreferrer', () => {
    // External origins: open in a new tab so the panel stays put,
    // rel guards against reverse-tabnabbing + referrer leakage.
    mounted = mountWithStatement('https://example.com/a11y');
    const link = ui().querySelector<HTMLAnchorElement>('.aw-footer-link');
    expect(link?.getAttribute('href')).toBe('https://example.com/a11y');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('renders no link for scheme-relative URLs (//host/...)', () => {
    mounted = mountWithStatement('//cdn.example.com/a11y.html');
    expect(ui().querySelector('.aw-footer-link')).toBeNull();
  });

  it('keeps hash-fragment URLs in same tab', () => {
    mounted = mountWithStatement('#a11y');
    const link = ui().querySelector<HTMLAnchorElement>('.aw-footer-link');
    expect(link?.hasAttribute('target')).toBe(false);
  });

  it('renders a mailto: link in the same tab', () => {
    mounted = mountWithStatement('mailto:a11y@example.com');
    const link = ui().querySelector<HTMLAnchorElement>('.aw-footer-link');
    expect(link?.getAttribute('href')).toBe('mailto:a11y@example.com');
    expect(link?.hasAttribute('target')).toBe(false);
  });

  it.each(['java\tscript:alert(1)', ' javascript:alert(1)', 'JAVASCRIPT:alert(1)'])(
    'renders no link for the unsafe scheme %j',
    (url) => {
      mounted = mountWithStatement(url);
      expect(ui().querySelector('.aw-footer-link')).toBeNull();
    },
  );
});

describe('host links in the footer (FEAT-12)', () => {
  const links = (): HTMLAnchorElement[] => [
    ...ui().querySelectorAll<HTMLAnchorElement>('.aw-footer-link'),
  ];

  it('renders none without config', () => {
    mounted = mount().handle;
    expect(links()).toHaveLength(0);
  });

  it('renders each configured link with its label, the statement first', () => {
    mounted = mount(undefined, {
      statementUrl: '/statement',
      feedbackUrl: 'mailto:a11y@example.com',
      easyLanguageUrl: '/easy',
      signLanguageUrl: 'https://example.com/sign',
    }).handle;
    expect(links().map((a) => [a.textContent, a.getAttribute('href'), a.target, a.rel])).toEqual([
      ['Accessibility statement', '/statement', '', ''],
      ['Report a barrier', 'mailto:a11y@example.com', '', ''],
      ['Easy read', '/easy', '', ''],
      ['Sign language', 'https://example.com/sign', '_blank', 'noopener noreferrer'],
    ]);
  });

  it('drops an unsafe URL and keeps the others', () => {
    mounted = mount(undefined, {
      feedbackUrl: 'java\tscript:alert(1)',
      easyLanguageUrl: '//evil.example/easy',
      signLanguageUrl: '/sign',
    }).handle;
    expect(links().map((a) => a.getAttribute('href'))).toEqual(['/sign']);
  });

  it('checks the URL again where it renders the link', () => {
    mounted = {
      ...openPanel({
        ui: widgetUi()!,
        // As if a caller had skipped resolveConfig().
        config: { ...buildConfig(), feedbackUrl: 'javascript:alert(1)' },
        locale: 'en',
        state: createDefaultState(),
        dispatch: () => {},
      }),
      setLocale: () => {},
    };
    expect(links()).toHaveLength(0);
  });

  it('switches the labels with the language of the open panel', () => {
    mounted = mount(undefined, {
      feedbackUrl: '/feedback',
      easyLanguageUrl: '/easy',
      signLanguageUrl: '/sign',
    }).handle;
    mounted.setLocale('de');
    expect(links().map((a) => a.textContent)).toEqual([
      'Barriere melden',
      'Leichte Sprache',
      'Gebärdensprache',
    ]);
  });
});

describe('read aloud (PLAT-09)', () => {
  const T = t('en');
  let speech: SpeechStub;
  const tile = (): HTMLButtonElement =>
    ui().querySelector<HTMLButtonElement>('[data-feature="tts"]')!;
  const row = (): HTMLElement => ui().querySelector<HTMLElement>('.aw-tts')!;
  const rate = (v: string): HTMLButtonElement =>
    row().querySelector<HTMLButtonElement>(`[data-v="${v}"]`)!;
  const pause = (): HTMLButtonElement =>
    row().querySelector<HTMLButtonElement>('[data-aw-action="pause"]')!;
  const live = (): string => ui().querySelector('.aw-live')!.textContent!;

  beforeEach(() => {
    speech = stubSpeech();
    vi.useFakeTimers();
    // Line breaks between the blocks, as innerText has them.
    setPage('<main lang="de"><h1>Titel</h1>\n<p>Erster Satz. Zweiter Satz.</p></main>');
  });

  afterEach(() => {
    mounted?.destroy();
    mounted = null;
    ttsStop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute('lang');
  });

  it('offers no tile where the browser cannot speak', () => {
    vi.unstubAllGlobals();
    mounted = mount().handle;
    expect(tile()).toBeNull();
    expect(ui().querySelector('.aw-tts')).toBeNull();
  });

  it('reads the main content in the page language, not the panel language', () => {
    const { handle, onStateChange } = mount();
    mounted = handle;
    expect(row().hidden).toBe(true);
    tile().click();
    expect(speech.last()).toMatchObject({ text: 'Titel', lang: 'de', rate: 1 });
    expect(tile().getAttribute('aria-checked')).toBe('true');
    expect(row().hidden).toBe(false);
    // On for the page (stateChange), never stored (ARCH-06).
    expect(onStateChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ features: expect.objectContaining({ tts: true }) }),
    );
    expect(loadState(STORAGE).features.tts).toBe(false);
    vi.advanceTimersByTime(150);
    expect(live()).toBe(`${T.features.tts}: ${T.values.on}`);
  });

  it('switches off and says so when the text has been read', () => {
    mounted = mount().handle;
    tile().click();
    speech.finish();
    speech.finish();
    expect(speech.texts()).toEqual(['Titel', 'Erster Satz.', 'Zweiter Satz.']);
    speech.finish();
    expect(tile().getAttribute('aria-checked')).toBe('false');
    expect(tile().querySelector('.aw-feat-badge')!.textContent).toBe(T.values.off);
    expect(row().hidden).toBe(true);
    expect(loadState(STORAGE).features.tts).toBe(false);
    vi.advanceTimersByTime(150);
    expect(live()).toBe(`${T.features.tts}: ${T.values.off}`);
  });

  it('switches off when speech is cancelled from outside', () => {
    mounted = mount().handle;
    tile().click();
    speech.last().onerror?.();
    expect(tile().getAttribute('aria-checked')).toBe('false');
  });

  it('a second click stops reading', () => {
    mounted = mount().handle;
    tile().click();
    tile().click();
    expect(speech.cancel).toHaveBeenCalled();
    expect(tile().getAttribute('aria-checked')).toBe('false');
    expect(loadState(STORAGE).features.tts).toBe(false);
  });

  it('shows the tile off at open, whatever an API call stored', () => {
    const stored = createDefaultState();
    stored.features.tts = true;
    mounted = mount(stored).handle;
    expect(tile().getAttribute('aria-checked')).toBe('false');
    expect(row().hidden).toBe(true);
  });

  it('pause is a toggle button that cuts off and resumes the sentence', () => {
    mounted = mount().handle;
    tile().click();
    pause().click();
    expect(pause().getAttribute('aria-pressed')).toBe('true');
    expect(speech.cancel).toHaveBeenCalled();
    expect(tile().getAttribute('aria-checked')).toBe('true');
    pause().click();
    expect(pause().getAttribute('aria-pressed')).toBe('false');
    expect(speech.texts()).toEqual(['Titel', 'Titel']);
  });

  it('speed is a radiogroup; the choice applies at once and persists', () => {
    mounted = mount().handle;
    tile().click();
    const group = row().querySelector('[role="radiogroup"]')!;
    expect(group.getAttribute('aria-label')).toBe(T.speech.speed);
    expect(Array.from(group.children, (b) => b.textContent)).toEqual([
      '0.75×',
      '1×',
      '1.25×',
      '1.5×',
    ]);
    expect(rate('1').getAttribute('aria-checked')).toBe('true');
    rate('1.25').click();
    expect(rate('1.25').getAttribute('aria-checked')).toBe('true');
    expect(rate('1.25').tabIndex).toBe(0);
    expect(rate('1').tabIndex).toBe(-1);
    expect(speech.last()).toMatchObject({ text: 'Titel', rate: 1.25 });
    expect(loadState(STORAGE).ttsRate).toBe(1.25);
    vi.advanceTimersByTime(150);
    expect(live()).toBe(`${T.speech.speed}: 1.25×`);
  });

  it('starts at the stored speed', () => {
    mounted = mount({ ...createDefaultState(), ttsRate: 0.75 }).handle;
    tile().click();
    expect(speech.last().rate).toBe(0.75);
    expect(rate('0.75').getAttribute('aria-checked')).toBe('true');
  });

  it('formats the speeds for the panel language', () => {
    mounted = mount(undefined, {}, 'de').handle;
    expect(rate('0.75').textContent).toBe('0,75×');
  });

  it('keeps focus in the panel when reading ends inside the controls', () => {
    mounted = mount().handle;
    tile().click();
    rate('1.5').focus();
    speech.last().onerror?.();
    expect(activeEl()).toBe(tile());
  });

  it('keeps reading through API changes; reset() stops it', () => {
    mounted = mount().handle;
    tile().click();
    core().set('grayscale', true);
    expect(tile().getAttribute('aria-checked')).toBe('true');
    core().reset();
    expect(tile().getAttribute('aria-checked')).toBe('false');
    expect(speech.cancel).toHaveBeenCalled();
    vi.advanceTimersByTime(150);
    expect(live()).toBe(T.resetDone);
  });

  it('closing the panel stops reading and stores it off', () => {
    const { handle } = mount();
    tile().click();
    handle.destroy();
    expect(speech.cancel).toHaveBeenCalled();
    expect(ttsActive()).toBe(false);
    expect(loadState(STORAGE).features.tts).toBe(false);
  });
});

describe('structure navigation view (PLAT-10)', () => {
  const T = t('en');
  const tile = (): HTMLButtonElement =>
    ui().querySelector<HTMLButtonElement>('[data-feature="structureNav"]')!;
  const view = (): HTMLElement => ui().querySelector<HTMLElement>('[aria-labelledby="aw-nav-h"]')!;
  const entries = (): HTMLButtonElement[] =>
    Array.from(view().querySelectorAll<HTMLButtonElement>('.aw-nav button'));

  beforeEach(() => {
    setPage(
      '<nav aria-label="Main menu"><a href="/">Home</a></nav>' +
        '<main><h1 id="top">Welcome</h1><h3>Details</h3></main>',
    );
  });

  it('opens from a plain button tile, not a switch', () => {
    mounted = mount().handle;
    expect(tile().hasAttribute('role')).toBe(false);
    expect(tile().hasAttribute('aria-checked')).toBe(false);
    expect(tile().querySelector('.aw-feat-badge')).toBeNull();
  });

  it('replaces the settings inside the dialog and lists the page structure', () => {
    const { handle } = mount();
    mounted = handle;
    tile().click();
    const main = handle.root.querySelector('.aw-feat-grid')!.closest('[hidden]');
    expect(main).not.toBeNull();
    expect(view().hidden).toBe(false);
    expect(handle.root.contains(view())).toBe(true);
    expect(view().getAttribute('role')).toBe('group');
    expect(ui().getElementById('aw-nav-h')!.textContent).toBe(T.features.structureNav);
    // Landmark type or heading level, then the name — never the panel's own headings.
    expect(entries().map((b) => b.textContent)).toEqual([
      `${T.landmarks.navigation}Main menu`,
      T.landmarks.main,
      'H1Welcome',
      'H3Details',
    ]);
    expect(entries()[3]!.parentElement!.style.paddingInlineStart).toBe('2em');
    expect(activeEl()).toBe(entries()[0]);
    // Nothing changed in the state.
    expect(loadState(STORAGE).features.structureNav).toBe(false);
  });

  // WCAG 3.1.2: a heading or landmark name is page text, in the language of
  // its place in the page, not in the panel's.
  it("marks each name with the language of the page text, not the panel's", () => {
    document.documentElement.lang = 'de';
    setPage(
      '<main><h1>Willkommen</h1>' +
        '<section lang="fr" aria-label="Accueil"><h2>Bonjour</h2></section></main>',
    );
    try {
      mounted = mount().handle;
      tile().click();
      const names = entries().map((b) => b.querySelector('span:not(.aw-feat-badge)'));
      expect(names.map((n) => n && [n.textContent, n.getAttribute('lang')])).toEqual([
        null,
        ['Willkommen', 'de'],
        ['Accueil', 'fr'],
        ['Bonjour', 'fr'],
      ]);
      expect(names[1]!.getAttribute('dir')).toBe('auto');
      // A page that names no language: unknown, not the panel's.
      mounted.destroy();
      document.documentElement.removeAttribute('lang');
      mounted = mount().handle;
      tile().click();
      expect(entries()[1]!.querySelector('span:not(.aw-feat-badge)')!.getAttribute('lang')).toBe(
        '',
      );
    } finally {
      document.documentElement.removeAttribute('lang');
    }
  });

  it('shows the empty message and focuses the back button on a page without structure', () => {
    setPage('<p>Just text.</p>');
    mounted = mount().handle;
    tile().click();
    expect(entries()).toEqual([]);
    expect(view().querySelector('.aw-nav li')!.textContent).toBe(T.structureNavEmpty);
    expect(activeEl()).toBe(view().querySelector('[data-aw-action="back"]'));
  });

  it('Escape returns to the settings and keeps the panel open', () => {
    const { handle, onClose } = mount();
    mounted = handle;
    tile().click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(view().hidden).toBe(true);
    expect(handle.root.querySelector('.aw-feat-grid')!.closest('[hidden]')).toBeNull();
    expect(activeEl()).toBe(tile());
    // Then as before: the focused tile's tooltip first, then the panel.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).not.toHaveBeenCalled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('the back button returns to the settings', () => {
    mounted = mount().handle;
    tile().click();
    const back = view().querySelector<HTMLButtonElement>('[data-aw-action="back"]')!;
    expect(back.textContent).toBe(T.back);
    back.click();
    expect(view().hidden).toBe(true);
    expect(activeEl()).toBe(tile());
  });

  it('an entry closes the dialog, then focuses and scrolls to its target without ids', () => {
    const { handle, onClose } = mount();
    mounted = handle;
    const h3 = document.querySelector('h3')!;
    h3.scrollIntoView = vi.fn();
    const hash = location.hash;
    tile().click();
    entries()[3]!.click();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(activeEl()).toBe(h3);
    expect(h3.getAttribute('tabindex')).toBe('-1');
    expect(h3.hasAttribute('id')).toBe(false);
    expect(h3.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(location.hash).toBe(hash);
  });

  it('jumps without smooth scrolling while animations are paused', () => {
    const stored = createDefaultState();
    stored.features.pauseAnimations = true;
    mounted = mount(stored).handle;
    const h1 = document.querySelector('h1')!;
    h1.scrollIntoView = vi.fn();
    tile().click();
    entries()[2]!.click();
    expect(h1.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });

  it('names landmarks and the back button in the panel language', () => {
    mounted = mount(undefined, {}, 'de').handle;
    tile().click();
    const de = t('de');
    expect(entries()[1]!.textContent).toBe(de.landmarks.main);
    expect(view().querySelector('[data-aw-action="back"]')!.textContent).toBe(de.back);
  });
});

// WCAG 2.4.6: align text moves running text to the start of the page's
// direction, so its label and icon name that edge, not the start of the
// panel language's.
describe('align text label (FEAT-14)', () => {
  const label = (): string | null => ui().getElementById('aw-lbl-textAlign')!.textContent;
  const mirrored = (): boolean =>
    ui().querySelector('[data-feature="textAlign"] .aw-feat-icon')!.classList.contains('aw-mirror');

  it('names the edge of the page direction, whatever the panel language', () => {
    try {
      mounted = mount().handle;
      expect([label(), mirrored()]).toEqual(['Align text left', false]);
      mounted.setLocale('ar');
      expect([label(), mirrored()]).toEqual([t('ar').features.textAlign, false]);
      expect(t('ar').features.textAlign).not.toBe(t('ar').textAlignRight);

      mounted.destroy();
      document.body.style.direction = 'rtl';
      mounted = mount().handle;
      expect([label(), mirrored()]).toEqual(['Align text right', true]);
      expect(settingStatus('textAlign', createDefaultState(), t('en'))).toBe(
        'Align text right: Off',
      );
    } finally {
      document.body.style.removeProperty('direction');
    }
  });

  // The switch's status line comes from the core's dispatch() (ARCH-07),
  // not from the panel: it must name the same edge as the label.
  it('announces the edge its label names when the switch is pressed', () => {
    vi.useFakeTimers();
    document.body.style.direction = 'rtl';
    try {
      mounted = mount().handle;
      ui().querySelector<HTMLElement>('[data-feature="textAlign"]')!.click();
      vi.advanceTimersByTime(150);
      expect(ui().querySelector('.aw-live')?.textContent).toBe('Align text right: On');
    } finally {
      vi.useRealTimers();
      document.body.style.removeProperty('direction');
    }
  });
});
