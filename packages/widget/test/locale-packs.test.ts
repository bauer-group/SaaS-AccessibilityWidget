/**
 * Locale packs (ARCH-09): the core embeds de and en and fetches every other
 * locale from i18n/<code>.json next to its own script. Here fetch is a stub;
 * the browser project loads the real packs, SRI digests included.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { loadLocale } from '../src/i18n/load.js';
import { translations } from '../src/i18n/index.js';
import { ALL_TRANSLATIONS } from '../src/i18n/all.js';
import { loadState } from '../src/state.js';
import { onWidgetEvent, type WidgetEventMap } from '../src/util/events.js';
import type { Locale } from '../src/types/index.js';

import '../src/core.js';
import { makeUi, widgetUi } from './ui.js';

/** The widget's shadow root (PLAT-04), else the document: where its UI is looked for. */
const ui = (): Document | ShadowRoot => widgetUi() ?? document;

const STORAGE = 'aw-packs-test';
const DEFAULT_BASE = 'http://localhost/accessibility-widget/i18n/';

/** A fetch stub whose responses the test settles, one per request. */
function stubFetch(): {
  fetch: ReturnType<typeof vi.fn>;
  respond(body: string, status?: number): void;
  fail(): void;
} {
  const queue: { resolve(r: Response): void; reject(e: Error): void }[] = [];
  const fetch = vi.fn(
    () => new Promise<Response>((resolve, reject) => queue.push({ resolve, reject })),
  );
  vi.stubGlobal('fetch', fetch);
  return {
    fetch,
    respond: (body, status = 200) => queue.shift()!.resolve(new Response(body, { status })),
    fail: () => queue.shift()!.reject(new TypeError('Failed to fetch')),
  };
}

const pack = (locale: Locale): string => JSON.stringify(ALL_TRANSLATIONS[locale]);

/** Settle pending promise callbacks (fetch → json → render). */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** The `error` events of each test in the calling describe block. */
function errors(): WidgetEventMap['error'][] {
  const seen: WidgetEventMap['error'][] = [];
  let off = (): void => {};
  beforeEach(() => {
    seen.length = 0;
    off = onWidgetEvent('error', (d) => seen.push(d));
  });
  afterEach(() => off());
  return seen;
}

beforeEach(() => {
  document.body.replaceChildren();
  // A fresh shadow root for the widget, handed over as the loader does (PLAT-04).
  window.AccessibilityWidgetCore!.mount(makeUi());
  localStorage.clear();
  window.AccessibilityWidgetConfig = { storageKey: STORAGE };
  // A fresh memory: de and en only.
  for (const code of Object.keys(translations)) {
    if (code !== 'de' && code !== 'en') delete translations[code as Locale];
  }
});

afterEach(() => {
  window.AccessibilityWidgetCore?.close();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (Object.prototype as Record<string, unknown>).corePath;
});

describe('loadLocale', () => {
  it('answers de and en from memory', async () => {
    const { fetch } = stubFetch();
    expect(await loadLocale('de')).toBe(ALL_TRANSLATIONS.de);
    expect(await loadLocale('en')).toBe(ALL_TRANSLATIONS.en);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fetches a pack once, as CORS without credentials, next to the default core', async () => {
    const net = stubFetch();
    const first = loadLocale('fr');
    const second = loadLocale('fr');
    expect(net.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = net.fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${DEFAULT_BASE}fr.json`);
    expect(init).toMatchObject({ mode: 'cors', credentials: 'omit' });
    // The build's digest of the pack (none in the unit tests' define).
    expect(init.integrity).toBe(__AW_LOCALE_SRI__.fr);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    net.respond(pack('fr'));
    expect((await first).title).toBe('Accessibilité');
    expect(await second).toBe(await first);
    expect(translations.fr).toBe(await first);
    expect(await loadLocale('fr')).toBe(await first);
    expect(net.fetch).toHaveBeenCalledTimes(1);
  });

  it('resolves the pack next to a configured corePath', async () => {
    window.AccessibilityWidgetConfig = { corePath: 'https://cdn.example/aw/core.js?v=3#x' };
    const net = stubFetch();
    const loaded = loadLocale('ja');
    expect(net.fetch.mock.calls[0]?.[0]).toBe('https://cdn.example/aw/i18n/ja.json');
    net.respond(pack('ja'));
    await loaded;
  });

  it('resolves a relative corePath against the page', async () => {
    window.AccessibilityWidgetConfig = { corePath: 'assets/core.js' };
    const net = stubFetch();
    const loaded = loadLocale('it');
    expect(net.fetch.mock.calls[0]?.[0]).toBe('http://localhost/assets/i18n/it.json');
    net.respond(pack('it'));
    await loaded;
  });

  it('takes no corePath from a polluted Object.prototype (SEC-02)', async () => {
    (Object.prototype as Record<string, unknown>).corePath = 'https://evil.example/x.js';
    const net = stubFetch();
    const loaded = loadLocale('es');
    expect(net.fetch.mock.calls[0]?.[0]).toBe(`${DEFAULT_BASE}es.json`);
    net.respond(pack('es'));
    await loaded;
  });

  describe('falls back to English for the rest of the page', () => {
    const seen = errors();

    it('when the request fails (offline)', async () => {
      const net = stubFetch();
      const loaded = loadLocale('pl');
      net.fail();
      expect(await loaded).toBe(ALL_TRANSLATIONS.en);
      expect(translations.pl).toBe(ALL_TRANSLATIONS.en);
      expect(seen).toEqual([
        { phase: 'locale-load', url: `${DEFAULT_BASE}pl.json`, source: 'loader' },
      ]);
      // Reported once: no second request, no second event.
      expect(await loadLocale('pl')).toBe(ALL_TRANSLATIONS.en);
      expect(net.fetch).toHaveBeenCalledTimes(1);
      expect(seen).toHaveLength(1);
    });

    it('on an HTTP error', async () => {
      const net = stubFetch();
      const loaded = loadLocale('tr');
      net.respond('Not found', 404);
      expect(await loaded).toBe(ALL_TRANSLATIONS.en);
      expect(seen).toEqual([
        { phase: 'locale-load', url: `${DEFAULT_BASE}tr.json`, source: 'loader' },
      ]);
    });

    it('on a body that is no JSON, or no pack', async () => {
      const net = stubFetch();
      const broken = loadLocale('nl');
      net.respond('{"title":');
      expect(await broken).toBe(ALL_TRANSLATIONS.en);
      const empty = loadLocale('sv');
      net.respond('null');
      expect(await empty).toBe(ALL_TRANSLATIONS.en);
      const other = loadLocale('cs');
      net.respond('{"x":1}');
      expect(await other).toBe(ALL_TRANSLATIONS.en);
      expect(seen.map((e) => e.url)).toEqual(
        ['nl', 'sv', 'cs'].map((code) => `${DEFAULT_BASE}${code}.json`),
      );
    });

    it('when the corePath cannot be a base URL', async () => {
      window.AccessibilityWidgetConfig = { corePath: 'data:text/plain,x' };
      const net = stubFetch();
      expect(await loadLocale('ro')).toBe(ALL_TRANSLATIONS.en);
      expect(net.fetch).not.toHaveBeenCalled();
      expect(seen).toEqual([{ phase: 'locale-load', url: '', source: 'loader' }]);
    });

    it('when the request hangs for 10 s', async () => {
      vi.useFakeTimers();
      try {
        // A fetch that only ends when its signal aborts.
        const fetch = vi.fn(
          (_url: string, init: RequestInit) =>
            new Promise<Response>((_resolve, reject) =>
              init.signal!.addEventListener('abort', () =>
                reject(new DOMException('', 'AbortError')),
              ),
            ),
        );
        vi.stubGlobal('fetch', fetch);
        const loaded = loadLocale('hu');
        await vi.advanceTimersByTimeAsync(9_999);
        expect(seen).toEqual([]);
        await vi.advanceTimersByTimeAsync(1);
        expect(await loaded).toBe(ALL_TRANSLATIONS.en);
        expect(seen).toEqual([
          { phase: 'locale-load', url: `${DEFAULT_BASE}hu.json`, source: 'loader' },
        ]);
      } finally {
        vi.useRealTimers();
      }
    });

    it('with a debug warning', async () => {
      window.AccessibilityWidgetConfig = { debug: true };
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const net = stubFetch();
      const loaded = loadLocale('el');
      net.fail();
      await loaded;
      expect(String(warn.mock.calls[0]?.[0])).toContain('"el"');
    });
  });
});

describe('the core script URL (SEC-02)', () => {
  // The URL is read once, when load.ts runs: a fresh module per case.
  async function loadWith(current: unknown): Promise<typeof import('../src/i18n/load.js')> {
    vi.resetModules();
    const desc = Object.getOwnPropertyDescriptor(Document.prototype, 'currentScript')!;
    Object.defineProperty(Document.prototype, 'currentScript', {
      configurable: true,
      get: () => current,
    });
    try {
      return await import('../src/i18n/load.js');
    } finally {
      Object.defineProperty(Document.prototype, 'currentScript', desc);
    }
  }
  const script = (src: string): HTMLScriptElement => {
    const s = document.createElement('script');
    s.src = src;
    return s;
  };
  const urlOf = async (current: unknown): Promise<unknown> => {
    const { loadLocale: load } = await loadWith(current);
    const net = stubFetch();
    void load('ko');
    return net.fetch.mock.calls[0]?.[0];
  };

  it('puts the packs next to the core script that runs', async () => {
    expect(
      await urlOf(script('https://cdn.example/aw/1.7.0/accessibility-widget-core.min.js?x=1')),
    ).toBe('https://cdn.example/aw/1.7.0/i18n/ko.json');
  });

  it('uses corePath for a core bundled into another script', async () => {
    window.AccessibilityWidgetConfig = { corePath: '/assets/aw/core.js' };
    expect(await urlOf(script('https://site.example/app.bundle.js'))).toBe(
      'http://localhost/assets/aw/i18n/ko.json',
    );
  });

  it('takes no URL from an element that is not a <script>', async () => {
    const img = document.createElement('img');
    img.setAttribute('src', 'https://evil.example/accessibility-widget-core.min.js');
    expect(await urlOf(img)).toBe(`${DEFAULT_BASE}ko.json`);
  });
});

describe('the panel while a pack loads', () => {
  const core = (): NonNullable<Window['AccessibilityWidgetCore']> =>
    window.AccessibilityWidgetCore!;
  interface Panel {
    root: HTMLElement;
    setLocale(locale: Locale): void;
    destroy(): void;
  }
  let panel: Panel | null = null;
  /** Open the panel through the core in `locale`, as the loader does. */
  const open = (locale: Locale): Panel => {
    core().open({ locale });
    return (panel = {
      root: ui().getElementById('aw-panel')!,
      setLocale: (next) => void core().setLocale(next),
      destroy: () => core().close(),
    });
  };
  const title = (): string | null | undefined => ui().querySelector('#aw-panel-title')?.textContent;
  const live = (): string | null | undefined => ui().querySelector('.aw-live')?.textContent;
  const busy = (root: HTMLElement): boolean =>
    !!root.querySelector('.aw-live ~ div[aria-busy="true"]');
  const seen = errors();

  afterEach(() => {
    panel?.destroy();
    panel = null;
  });

  it('opens in English, busy, and switches once the pack has loaded', async () => {
    const net = stubFetch();
    const { root } = open('fr');
    expect(root.lang).toBe('en');
    expect(title()).toBe('Accessibility');
    expect(busy(root)).toBe(true);
    // The language select names the choice at once.
    expect(root.querySelector<HTMLSelectElement>('select.aw-lang')?.value).toBe('fr');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('Loading…');

    net.respond(pack('fr'));
    await settle();
    expect(root.lang).toBe('fr');
    expect(title()).toBe('Accessibilité');
    expect(busy(root)).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('Français');
  });

  it('keeps the shown language while a chosen one loads, then switches', async () => {
    const net = stubFetch();
    const { root } = open('de');
    const select = root.querySelector<HTMLSelectElement>('select.aw-lang')!;
    select.value = 'ar';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    // Stored at once; German, marked as such, until the pack is there.
    expect(loadState(STORAGE).locale).toBe('ar');
    expect([root.lang, root.dir, title()]).toEqual(['de', 'ltr', 'Barrierefreiheit']);
    expect(busy(root)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('Wird geladen …');

    net.respond(pack('ar'));
    await settle();
    expect([root.lang, root.dir, title()]).toEqual(['ar', 'rtl', ALL_TRANSLATIONS.ar.title]);
    expect(select.value).toBe('ar');
  });

  it('shows English, marked as such, when the pack fails', async () => {
    const net = stubFetch();
    const { root } = open('he');
    net.fail();
    await settle();
    expect([root.lang, root.dir, title()]).toEqual(['en', 'ltr', 'Accessibility']);
    expect(busy(root)).toBe(false);
    // The choice stays: the select and the stored state keep it.
    expect(root.querySelector<HTMLSelectElement>('select.aw-lang')?.value).toBe('he');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('English');
    expect(seen).toEqual([
      { phase: 'locale-load', url: `${DEFAULT_BASE}he.json`, source: 'loader' },
    ]);
  });

  it('shows the last choice when an earlier pack arrives late', async () => {
    const net = stubFetch();
    const handle = open('en');
    handle.setLocale('vi');
    handle.setLocale('de');
    expect([handle.root.lang, title()]).toEqual(['de', 'Barrierefreiheit']);
    expect(busy(handle.root)).toBe(false);
    net.respond(pack('vi'));
    await settle();
    expect([handle.root.lang, title()]).toEqual(['de', 'Barrierefreiheit']);
  });

  it('confirms a reset to a language whose pack an earlier request still waits for', async () => {
    // Configured French: the panel waits for the fr pack, German is chosen
    // meanwhile, and a reset returns to French while the same pack loads.
    // Both requests applied it, and the second said "Français" over the
    // confirmation the first had just queued (WCAG 4.1.3).
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, locale: 'fr' };
    const net = stubFetch();
    const handle = open('fr');
    handle.setLocale('de');
    expect(handle.root.lang).toBe('de');
    core().reset();
    expect(net.fetch).toHaveBeenCalledTimes(1);

    net.respond(pack('fr'));
    await settle();
    expect([handle.root.lang, title()]).toEqual(['fr', 'Accessibilité']);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe(ALL_TRANSLATIONS.fr.resetDone);
  });

  it('says a status at once while a pack loads, and no older reset after it', async () => {
    // A visitor's German, French configured: the reset loads the fr pack
    // and holds its confirmation. A switch turned on meanwhile is said at
    // once, in German, and the pack then names its language; it said the
    // stale "Réglages réinitialisés." last, as if the switch were undone.
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, locale: 'fr' };
    localStorage.setItem(STORAGE, JSON.stringify({ locale: 'de' }));
    const net = stubFetch();
    core().open({});
    const root = ui().getElementById('aw-panel')!;
    expect(root.lang).toBe('de');
    core().reset();
    root.querySelector<HTMLElement>('[data-feature="grayscale"]')!.click();
    expect(root.querySelector('[data-feature="grayscale"]')?.getAttribute('aria-checked')).toBe(
      'true',
    );
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('Graustufen: An');

    net.respond(pack('fr'));
    await settle();
    expect(root.lang).toBe('fr');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('Français');
  });

  it('says every stepper press at once while a pack loads', async () => {
    // A stepper's buttons change nothing a screen reader reads again: held
    // until the pack came, up to 10 s on a hanging network, a press went
    // unheard and only the last one was said.
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, locale: 'fr' };
    const net = stubFetch();
    const { root } = open('fr');
    const plus = root.querySelector<HTMLElement>('[data-feature="fontSize"] [data-v="1"]')!;
    plus.click();
    await new Promise((resolve) => setTimeout(resolve, 150));
    const first = live();
    expect(first).toMatch(/^Font size/);
    plus.click();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toMatch(/^Font size/);
    expect(live()).not.toBe(first);

    net.respond(pack('fr'));
    await settle();
    expect(root.lang).toBe('fr');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('Français');
  });

  it('writes a status the pack overtakes in its strings, under no language name', async () => {
    // A pack arriving within announce()'s delay switched the panel's lang
    // under a status still put in the old language's words; or it said
    // the language's name over the status (ARCH-04).
    const net = stubFetch();
    const handle = open('de');
    handle.setLocale('fr');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('Wird geladen …');
    handle.root.querySelector<HTMLElement>('[data-feature="grayscale"]')!.click();
    net.respond(pack('fr'));
    await settle();
    expect(handle.root.lang).toBe('fr');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe(
      `${ALL_TRANSLATIONS.fr.features.grayscale}: ${ALL_TRANSLATIONS.fr.values.on}`,
    );
  });

  it('confirms a reset that follows a status within the delay, not the status', async () => {
    // The status waited in announce()'s delay, and the reset, back to a
    // language in memory, applied at once: its confirmation was dropped
    // and the status, which the reset had undone, was written instead.
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, locale: 'de' };
    localStorage.setItem(STORAGE, JSON.stringify({ locale: 'en' }));
    core().open({});
    const root = ui().getElementById('aw-panel')!;
    expect(root.lang).toBe('en');
    root.querySelector<HTMLElement>('[data-feature="grayscale"]')!.click();
    core().reset();
    expect(root.lang).toBe('de');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe(ALL_TRANSLATIONS.de.resetDone);
  });

  it('confirms a reset made while the pack of the language it keeps still loads', async () => {
    // French configured and shown, its pack still loading: the reset keeps
    // the language, and the pack, arriving within announce()'s delay, said
    // "Français" over its confirmation.
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, locale: 'fr' };
    const net = stubFetch();
    const { root } = open('fr');
    core().reset();
    net.respond(pack('fr'));
    await settle();
    expect(root.lang).toBe('fr');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe(ALL_TRANSLATIONS.fr.resetDone);
  });

  it('keeps a held reset message when the host sets the configured language meanwhile', async () => {
    // An update without a message, here setLocale() of the language the
    // panel already loads, dropped the reset's confirmation for the
    // language's name.
    window.AccessibilityWidgetConfig = { storageKey: STORAGE, locale: 'fr' };
    localStorage.setItem(STORAGE, JSON.stringify({ locale: 'de' }));
    const net = stubFetch();
    core().open({});
    const root = ui().getElementById('aw-panel')!;
    core().reset();
    void core().setLocale('fr');
    net.respond(pack('fr'));
    await settle();
    expect(root.lang).toBe('fr');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe(ALL_TRANSLATIONS.fr.resetDone);
  });

  it('says English when the pack fails after a status was said', async () => {
    // A status said while the pack loaded silenced its arrival, also the
    // fall back to English after a failed load.
    const net = stubFetch();
    const handle = open('de');
    handle.setLocale('fr');
    handle.root.querySelector<HTMLElement>('[data-feature="grayscale"]')!.click();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('Graustufen: An');
    net.fail();
    await settle();
    expect(handle.root.lang).toBe('en');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(live()).toBe('English');
  });

  it('renders nothing after it was closed', async () => {
    const net = stubFetch();
    const { root } = open('uk');
    panel!.destroy();
    panel = null;
    net.respond(pack('uk'));
    await settle();
    expect(root.isConnected).toBe(false);
    expect(root.lang).toBe('en');
  });
});

describe('core.setLocale', () => {
  it('fetches the pack while the panel is closed, so the panel opens in it', async () => {
    const net = stubFetch();
    expect(window.AccessibilityWidgetCore!.setLocale('zh')).toBe(true);
    expect(net.fetch.mock.calls[0]?.[0]).toBe(`${DEFAULT_BASE}zh.json`);
    net.respond(pack('zh'));
    await settle();
    window.AccessibilityWidgetCore!.open({});
    expect(ui().getElementById('aw-panel')?.getAttribute('lang')).toBe('zh');
  });

  it('lets the open panel load it', async () => {
    const net = stubFetch();
    window.AccessibilityWidgetCore!.open({ locale: 'en' });
    window.AccessibilityWidgetCore!.setLocale('bn');
    expect(net.fetch).toHaveBeenCalledTimes(1);
    net.respond(pack('bn'));
    await settle();
    expect(ui().getElementById('aw-panel')?.getAttribute('lang')).toBe('bn');
  });
});
