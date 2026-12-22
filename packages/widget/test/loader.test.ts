/**
 * Integration tests for the loader IIFE — the code that renders the FAB
 * before first paint and keeps it in sync with the core bundle's lifecycle.
 *
 * Each test boots the loader fresh via vi.resetModules() so DOM + global
 * state don't leak between cases. Core is imported once at the top so
 * `window.AccessibilityWidgetCore.close()` is real when the toggle path
 * needs to call it.
 */
import { describe, it, expect, vi, afterEach, onTestFinished } from 'vitest';
import { SUPPORTED_LOCALES, type WidgetConfig, type WidgetState } from '../src/types/index.js';
import { CRITICAL_CSS } from '../src/styles/critical.js';

import '../src/core.js';

// Cross-test-file Window interface merging forces us to agree on the public
// API shape. We rely on the widget's own globals.d.ts to type
// `window.AccessibilityWidget` and `window.AccessibilityWidgetConfig`; here
// we only need the loader-only `__accessibilityWidgetLoaded` boot guard.
declare global {
  interface Window {
    __accessibilityWidgetLoaded?: boolean;
  }
}

/**
 * Boot a fresh loader instance. `initialState` is stored under the default
 * key, a string as it is (JSON text). `loaderSrc` simulates the `<script src>`
 * the loader was executed from (`document.currentScript`), `loaderNonce` its
 * CSP nonce; both omitted, currentScript stays null like in a bundled / module
 * context.
 */
async function bootLoader(
  config?: WidgetConfig,
  initialState?: WidgetState | string,
  loaderSrc?: string,
  loaderNonce?: string,
): Promise<HTMLButtonElement> {
  resetPage(config, initialState);
  // The loader reads currentScript through the Document.prototype getter
  // (markup cannot shadow it), so the mock replaces that getter.
  const realCurrentScript = Object.getOwnPropertyDescriptor(Document.prototype, 'currentScript')!;
  if (loaderSrc !== undefined || loaderNonce !== undefined) {
    const current = document.createElement('script');
    if (loaderSrc !== undefined) current.src = loaderSrc;
    if (loaderNonce !== undefined) current.nonce = loaderNonce;
    Object.defineProperty(Document.prototype, 'currentScript', {
      configurable: true,
      get: () => current,
    });
  }
  try {
    vi.resetModules();
    await import('../src/loader.js');
  } finally {
    Object.defineProperty(Document.prototype, 'currentScript', realCurrentScript);
  }
  const fab = document.querySelector<HTMLButtonElement>('[data-aw-fab]');
  if (!fab) throw new Error('FAB was not rendered by loader');
  return fab;
}

/** A fresh page: no widget DOM, styles, attributes or storage; `config` set. */
function resetPage(config?: WidgetConfig, initialState?: WidgetState | string): void {
  // The previous test's loader: its listeners would react to this one's page.
  window.AccessibilityWidget?.destroy();
  document.body.replaceChildren();
  document.head.querySelectorAll('[data-aw-css], script').forEach((n) => n.remove());
  document.getElementById('aw-critical-css')?.remove();
  document.adoptedStyleSheets = [];
  document.documentElement.removeAttribute('style');
  document.documentElement.removeAttribute('data-aw-instant');
  for (const a of Array.from(document.documentElement.attributes)) {
    if (a.name.startsWith('data-aw-')) document.documentElement.removeAttribute(a.name);
  }
  localStorage.clear();
  if (initialState) {
    localStorage.setItem(
      'accessibility-widget',
      typeof initialState === 'string' ? initialState : JSON.stringify(initialState),
    );
  }
  window.__accessibilityWidgetLoaded = false;
  window.AccessibilityWidgetConfig = config;
}

type AwApi = NonNullable<Window['AccessibilityWidget']>;

afterEach(() => {
  // Its observer would put the FAB back into the next test's <body>.
  window.AccessibilityWidget?.destroy();
  document.body.replaceChildren();
  window.__accessibilityWidgetLoaded = false;
});

describe('FAB rendering', () => {
  it('creates a button with role=button and proper ARIA wiring', async () => {
    const fab = await bootLoader();
    expect(fab.tagName).toBe('BUTTON');
    expect(fab.getAttribute('aria-haspopup')).toBe('dialog');
    expect(fab.getAttribute('aria-controls')).toBe('aw-panel');
    expect(fab.getAttribute('aria-expanded')).toBe('false');
  });

  it('honours the configured position via a class modifier', async () => {
    const fab = await bootLoader({ position: 'top-left' });
    expect(fab.classList.contains('aw-fab--top-left')).toBe(true);
  });

  // SEC-02: a constructed stylesheet, which CSP style-src does not restrict.
  it('injects the static critical CSS once, as an adopted stylesheet', async () => {
    await bootLoader();
    expect(document.adoptedStyleSheets).toHaveLength(1);
    const rules = Array.from(document.adoptedStyleSheets[0]!.cssRules, (r) => r.cssText);
    expect(rules.some((r) => r.startsWith('.aw-fab'))).toBe(true);
    expect(document.getElementById('aw-critical-css')).toBeNull();
  });
});

describe('locale detection', () => {
  it('ignores a stored locale that is an Object.prototype key', async () => {
    const fab = await bootLoader({ locale: 'de' }, {
      features: {},
      locale: 'constructor',
    } as unknown as WidgetState);
    expect(fab.getAttribute('aria-label')).toContain('Barrierefreiheit');
    expect(fab.lang).toBe('de');
  });

  it('falls back to detection for an unsupported configured locale, like the core', async () => {
    document.documentElement.lang = 'fr';
    try {
      const fab = await bootLoader({ locale: 'en-US' as never });
      expect(fab.getAttribute('aria-label')).toContain('Réglages');
      expect(fab.lang).toBe('fr');
    } finally {
      document.documentElement.removeAttribute('lang');
    }
  });

  it('uses persisted state.locale as the highest-priority source', async () => {
    // State.locale wins over config.locale and html[lang] — this is the
    // runtime override path that setLocale() writes to.
    const fab = await bootLoader({ locale: 'en' }, {
      features: {
        fontSize: false,
        lineHeight: false,
        letterSpacing: false,
        contrast: false,
        grayscale: false,
        invertColors: false,
        dyslexiaFont: false,
        highlightLinks: false,
        pauseAnimations: false,
        bigCursor: false,
        focusOutline: false,
        readingMask: false,
        readingGuide: false,
        tts: false,
        structureNav: false,
      },
      fontSizeLevel: 1,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'off',
      locale: 'ja',
    } as WidgetState);
    // The FAB aria-label uses the localised LABEL — Japanese "アクセシビリティ設定".
    expect(fab.getAttribute('aria-label')).toContain('アクセシビリティ');
  });

  it('falls back to config.locale when state.locale is unset', async () => {
    const fab = await bootLoader({ locale: 'fr' });
    expect(fab.getAttribute('aria-label')).toContain('Réglages');
  });

  // WCAG 3.1.2 (FEAT-11): the built-in name may differ from the page language.
  it('marks the built-in FAB name with its language', async () => {
    document.documentElement.lang = 'en';
    const fab = await bootLoader({ locale: 'fr' });
    expect(fab.lang).toBe('fr');
    document.documentElement.removeAttribute('lang');
  });

  it('leaves a host buttonLabel in the page language', async () => {
    const fab = await bootLoader({ locale: 'fr', buttonLabel: 'Accessibility' });
    expect(fab.getAttribute('aria-label')).toBe('Accessibility');
    expect(fab.hasAttribute('lang')).toBe(false);
  });

  it('rejects an invalid state.locale rather than trusting it blindly', async () => {
    const fab = await bootLoader({ locale: 'de' }, {
      features: {},
      fontSizeLevel: 1,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'off',
      locale: 'xx' as never,
    } as unknown as WidgetState);
    // "xx" is not a supported locale — fall through to config.locale (de).
    expect(fab.getAttribute('aria-label')).toContain('Barrierefreiheit');
  });

  // The labels are an array in the order of SUPPORTED_LOCALES: check each.
  const FAB_LABELS: Record<string, string> = {
    de: 'Barrierefreiheit einstellen',
    en: 'Accessibility settings',
    fr: 'Réglages d’accessibilité',
    es: 'Ajustes de accesibilidad',
    it: 'Impostazioni di accessibilità',
    pl: 'Ustawienia dostępności',
    tr: 'Erişilebilirlik ayarları',
    ar: 'إعدادات إمكانية الوصول',
    zh: '无障碍设置',
    hi: 'सुगम्यता सेटिंग्स',
    pt: 'Definições de acessibilidade',
    bn: 'অ্যাক্সেসযোগ্যতা সেটিংস',
    ru: 'Настройки доступности',
    ja: 'アクセシビリティ設定',
    ko: '접근성 설정',
    vi: 'Cài đặt trợ năng',
    fa: 'تنظیمات دسترس‌پذیری',
    ur: 'رسائی کی ترتیبات',
    th: 'การตั้งค่าการเข้าถึง',
    id: 'Pengaturan aksesibilitas',
    he: 'הגדרות נגישות',
    nl: 'Toegankelijkheidsinstellingen',
    sv: 'Tillgänglighetsinställningar',
    cs: 'Nastavení přístupnosti',
    el: 'Ρυθμίσεις προσβασιμότητας',
    hu: 'Akadálymentességi beállítások',
    ro: 'Setări de accesibilitate',
    uk: 'Налаштування доступності',
    lv: 'Pieejamības iestatījumi',
    bg: 'Настройки за достъпност',
    hr: 'Postavke pristupačnosti',
    da: 'Tilgængelighedsindstillinger',
    et: 'Juurdepääsetavuse seaded',
    fi: 'Saavutettavuusasetukset',
    ga: 'Socruithe inrochtaineachta',
    lt: 'Prieinamumo nustatymai',
    mt: 'Issettjar tal-aċċessibbiltà',
    sk: 'Nastavenia prístupnosti',
    sl: 'Nastavitve dostopnosti',
  };

  it('has a FAB name for every supported locale', () => {
    expect(Object.keys(FAB_LABELS)).toEqual([...SUPPORTED_LOCALES]);
  });

  it.each(Object.entries(FAB_LABELS))('names the FAB in %s', async (locale, label) => {
    const fab = await bootLoader({ locale: locale as never });
    expect(fab.getAttribute('aria-label')).toBe(label);
    expect(fab.lang).toBe(locale);
  });

  // PLAT-09: one rule with the core (shared/locale.ts).
  describe('auto', () => {
    afterEach(() => {
      document.documentElement.removeAttribute('lang');
      vi.restoreAllMocks();
    });

    it('labels the FAB in a supported page language', async () => {
      document.documentElement.lang = 'es-MX';
      const fab = await bootLoader();
      expect(fab.getAttribute('aria-label')).toBe('Ajustes de accesibilidad');
    });

    it('uses the browser language when the page language is unsupported', async () => {
      document.documentElement.lang = 'is';
      vi.spyOn(navigator, 'language', 'get').mockReturnValue('sv-SE');
      const fab = await bootLoader();
      expect(fab.getAttribute('aria-label')).toBe('Tillgänglighetsinställningar');
    });

    // V2-02: English, not German as in 1.x, unless fallbackLocale says otherwise.
    it('falls back to English when neither is supported', async () => {
      document.documentElement.lang = 'is';
      vi.spyOn(navigator, 'language', 'get').mockReturnValue('ka-GE');
      const fab = await bootLoader();
      expect(fab.getAttribute('aria-label')).toBe('Accessibility settings');
      expect(fab.lang).toBe('en');
    });

    it('falls back to a configured fallbackLocale', async () => {
      document.documentElement.lang = 'is';
      vi.spyOn(navigator, 'language', 'get').mockReturnValue('ka-GE');
      const fab = await bootLoader({ fallbackLocale: 'pl' });
      expect(fab.getAttribute('aria-label')).toBe('Ustawienia dostępności');
      expect(fab.lang).toBe('pl');
    });

    it('prefers a supported page language over fallbackLocale', async () => {
      document.documentElement.lang = 'fr';
      const fab = await bootLoader({ fallbackLocale: 'de' });
      expect(fab.lang).toBe('fr');
    });

    // The FAB is labelled before the core loads, the panel by the core.
    it.each([
      [undefined, 'en'],
      ['de', 'de'],
      ['xx', 'en'],
    ])('names FAB and panel alike for fallbackLocale %s', async (fallbackLocale, lang) => {
      document.documentElement.lang = 'is';
      vi.spyOn(navigator, 'language', 'get').mockReturnValue('ka-GE');
      const fab = await bootLoader({ fallbackLocale: fallbackLocale as never });
      const core = window.AccessibilityWidgetCore!;
      onTestFinished(() => core.close());
      core.open({});
      expect([fab.lang, document.getElementById('aw-panel')?.lang]).toEqual([lang, lang]);
    });
  });
});

const coreScripts = (): HTMLScriptElement[] =>
  Array.from(
    document.head.querySelectorAll<HTMLScriptElement>(
      'script[src*="accessibility-widget-core.min.js"]',
    ),
  );
const cssLink = (): HTMLLinkElement | null =>
  document.head.querySelector<HTMLLinkElement>('link[data-aw-css]');
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Make an API call that loads the core, let the core script it added load, and wait for it. */
function withCore<T>(call: () => Promise<T>): Promise<T> {
  const done = call();
  coreScripts()[0]?.dispatchEvent(new Event('load'));
  return done;
}

describe('FAB click — open path', () => {
  it('marks the FAB busy via ARIA while core is loading, keeping it focusable (A11Y-14)', async () => {
    const fab = await bootLoader({ debug: false });
    // Core is already imported in this test file, so window.AccessibilityWidgetCore exists.
    // But loader's loadCore() creates a fresh <script> tag whose onload never fires in
    // jsdom, so the busy state stays visible for the assertion.
    fab.focus();
    fab.click();
    expect(fab.getAttribute('aria-busy')).toBe('true');
    expect(fab.getAttribute('aria-disabled')).toBe('true');
    // Not the `disabled` property — that would drop focus to <body>.
    expect(fab.disabled).toBe(false);
    expect(document.activeElement).toBe(fab);
  });

  it('ignores further clicks while busy (no second core request)', async () => {
    const fab = await bootLoader();
    fab.click();
    fab.click();
    expect(coreScripts()).toHaveLength(1);
  });

  it('clears the busy state and opens the panel once core and stylesheet have loaded', async () => {
    const fab = await bootLoader();
    const openSpy = vi.spyOn(window.AccessibilityWidgetCore!, 'open').mockImplementation(() => {});
    fab.click();
    coreScripts()[0]!.dispatchEvent(new Event('load'));
    cssLink()!.dispatchEvent(new Event('load'));
    await flush();
    expect(fab.hasAttribute('aria-busy')).toBe(false);
    expect(fab.hasAttribute('aria-disabled')).toBe(false);
    expect(fab.getAttribute('aria-expanded')).toBe('true');
    // The loader's button opens the panel as 'loader' (ARCH-07).
    expect(openSpy).toHaveBeenCalledWith(expect.objectContaining({ trigger: fab }), 'loader');
    openSpy.mockRestore();
  });

  // The core can arrive before the stylesheet (a cold CDN edge cache): the
  // panel must not show unstyled meanwhile.
  it('waits for the stylesheet when the core arrives first', async () => {
    const fab = await bootLoader();
    const openSpy = vi.spyOn(window.AccessibilityWidgetCore!, 'open').mockImplementation(() => {});
    fab.click();
    coreScripts()[0]!.dispatchEvent(new Event('load'));
    await flush();
    expect(openSpy).not.toHaveBeenCalled();
    expect(fab.getAttribute('aria-busy')).toBe('true');

    cssLink()!.dispatchEvent(new Event('load'));
    await flush();
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(fab.hasAttribute('aria-busy')).toBe(false);
    openSpy.mockRestore();
  });

  it('opens unstyled when the stylesheet fails, and retries it next time', async () => {
    const fab = await bootLoader();
    const openSpy = vi.spyOn(window.AccessibilityWidgetCore!, 'open').mockImplementation(() => {});
    fab.click();
    coreScripts()[0]!.dispatchEvent(new Event('load'));
    cssLink()!.dispatchEvent(new Event('error'));
    await flush();
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(cssLink()).toBeNull();
    openSpy.mockRestore();
  });

  it('opens after 3 s when the stylesheet request hangs', async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const fab = await bootLoader();
    const openSpy = vi.spyOn(window.AccessibilityWidgetCore!, 'open').mockImplementation(() => {});
    const opened = window.AccessibilityWidget!.open();
    fab.click();
    coreScripts()[0]!.dispatchEvent(new Event('load'));
    await vi.advanceTimersByTimeAsync(2999);
    expect(openSpy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await opened;
    // The API call and the click, each once.
    expect(openSpy).toHaveBeenCalledTimes(2);
    // The stylesheet stays: it may still arrive.
    expect(cssLink()).not.toBeNull();
    openSpy.mockRestore();
  });
});

describe('default core/CSS location (ARCH-01)', () => {
  const CDN = 'https://widgets.professional-hosting.com/accessibility-widget';
  // vitest.config.ts bakes version 0.0.0-dev → floating alias "v0".

  async function requestedAssets(
    loaderSrc?: string,
    config?: WidgetConfig,
  ): Promise<{ core: HTMLScriptElement; css: HTMLLinkElement | null }> {
    const fab = await bootLoader(config, undefined, loaderSrc);
    fab.click();
    // bootLoader() cleared <head> scripts, so the only one is the core request.
    const core = document.head.querySelector<HTMLScriptElement>('script');
    if (!core) throw new Error('loader did not request the core');
    return { core, css: cssLink() };
  }

  it('CDN floating alias → immutable sibling of the baked version, with baked SRI', async () => {
    const { core, css } = await requestedAssets(`${CDN}/v0/accessibility-widget-loader.min.js`);
    expect(core.src).toBe(`${CDN}/0.0.0-dev/accessibility-widget-core.min.js`);
    expect(core.integrity).toBe('sha384-test-core');
    expect(core.crossOrigin).toBe('anonymous');
    expect(css?.href).toBe(`${CDN}/0.0.0-dev/accessibility-widget.min.css`);
    expect(css?.integrity).toBe('sha384-test-css');
    expect(css?.crossOrigin).toBe('anonymous');
  });

  it('CDN immutable version → same directory, with baked SRI', async () => {
    const { core, css } = await requestedAssets(
      `${CDN}/0.0.0-dev/accessibility-widget-loader.min.js`,
    );
    expect(core.src).toBe(`${CDN}/0.0.0-dev/accessibility-widget-core.min.js`);
    expect(core.integrity).toBe('sha384-test-core');
    expect(css?.href).toBe(`${CDN}/0.0.0-dev/accessibility-widget.min.css`);
  });

  it('CDN alias of a different major is not rewritten', async () => {
    const { core } = await requestedAssets(`${CDN}/v9/accessibility-widget-loader.min.js`);
    expect(core.src).toBe(`${CDN}/v9/accessibility-widget-core.min.js`);
  });

  it('self-hosted subdirectory (same origin) → sibling files without baked SRI', async () => {
    // Self-hosted names are mutable: a cached older loader must still load a
    // newer core after an in-place upgrade, so no build hash is pinned.
    const { core, css } = await requestedAssets(
      'http://localhost/static/a11y/accessibility-widget-loader.min.js?ver=3',
    );
    expect(core.src).toBe('http://localhost/static/a11y/accessibility-widget-core.min.js');
    expect(core.integrity).toBeFalsy();
    expect(core.crossOrigin).toBeFalsy();
    expect(css?.href).toBe('http://localhost/static/a11y/accessibility-widget.min.css');
    expect(css?.integrity).toBeFalsy();
    expect(css?.crossOrigin).toBeFalsy();
  });

  it('self-hosted with explicit integrity → the host-supplied hash is applied', async () => {
    const { core, css } = await requestedAssets(
      'http://localhost/static/a11y/accessibility-widget-loader.min.js',
      { coreIntegrity: 'sha384-user-core', cssIntegrity: 'sha384-user-css' },
    );
    expect(core.integrity).toBe('sha384-user-core');
    expect(core.crossOrigin).toBe('anonymous');
    expect(css?.integrity).toBe('sha384-user-css');
  });

  it('never applies the floating-alias rewrite to other origins', async () => {
    const { core } = await requestedAssets(
      'http://localhost/accessibility-widget/v0/accessibility-widget-loader.min.js',
    );
    expect(core.src).toBe(
      'http://localhost/accessibility-widget/v0/accessibility-widget-core.min.js',
    );
  });

  it('self-hosted on a foreign non-CDN origin → sibling files without SRI/CORS', async () => {
    const { core, css } = await requestedAssets(
      'https://static.example.com/a11y/accessibility-widget-loader.js',
    );
    expect(core.src).toBe('https://static.example.com/a11y/accessibility-widget-core.min.js');
    expect(core.integrity).toBeFalsy();
    expect(core.crossOrigin).toBeFalsy();
    expect(css?.integrity).toBeFalsy();
  });

  it('bundled / no currentScript → legacy root-relative default, no baked SRI', async () => {
    const { core, css } = await requestedAssets(undefined);
    expect(core.src).toBe('http://localhost/accessibility-widget/accessibility-widget-core.min.js');
    expect(core.integrity).toBeFalsy();
    expect(core.crossOrigin).toBeFalsy();
    expect(css?.href).toBe('http://localhost/accessibility-widget/accessibility-widget.min.css');
    expect(css?.integrity).toBeFalsy();
  });

  it('currentScript of an app bundle (not the loader file) → legacy default', async () => {
    const { core } = await requestedAssets('http://localhost/assets/index-3f2a1b.js');
    expect(core.src).toBe('http://localhost/accessibility-widget/accessibility-widget-core.min.js');
    expect(core.integrity).toBeFalsy();
  });

  it('user-supplied corePath wins and never gets the baked SRI', async () => {
    const { core, css } = await requestedAssets(`${CDN}/v0/accessibility-widget-loader.min.js`, {
      corePath: '/vendor/core.js',
    });
    expect(core.src).toBe('http://localhost/vendor/core.js');
    expect(core.integrity).toBeFalsy();
    expect(core.crossOrigin).toBeFalsy();
    // cssPath was not supplied → still the derived, pinned default.
    expect(css?.href).toBe(`${CDN}/0.0.0-dev/accessibility-widget.min.css`);
    expect(css?.integrity).toBe('sha384-test-css');
  });

  it('user-supplied integrity is honoured for user-supplied paths', async () => {
    const { core, css } = await requestedAssets(undefined, {
      corePath: '/vendor/core.js',
      cssPath: '/vendor/widget.css',
      coreIntegrity: 'sha384-user-core',
      cssIntegrity: 'sha384-user-css',
    });
    expect(core.integrity).toBe('sha384-user-core');
    expect(core.crossOrigin).toBe('anonymous');
    expect(css?.href).toBe('http://localhost/vendor/widget.css');
    expect(css?.integrity).toBe('sha384-user-css');
  });
});

describe('core load failure → retry (ARCH-05)', () => {
  it('removes the failed script, emits an error event and retries on the next click', async () => {
    const fab = await bootLoader();
    const errors: unknown[] = [];
    const off = window.AccessibilityWidget!.on('error', (d) => errors.push(d));

    fab.click();
    const first = coreScripts()[0]!;
    first.dispatchEvent(new Event('error'));
    await flush();

    expect(first.isConnected).toBe(false);
    expect(errors).toEqual([
      {
        phase: 'core-load',
        url: '/accessibility-widget/accessibility-widget-core.min.js',
        source: 'loader',
      },
    ]);
    expect(fab.hasAttribute('aria-busy')).toBe(false);
    expect(fab.hasAttribute('aria-disabled')).toBe(false);

    fab.click();
    const retry = coreScripts();
    expect(retry).toHaveLength(1);
    expect(retry[0]).not.toBe(first);
    off();
  });

  it('API calls also retry after a failed load (no cached rejection)', async () => {
    await bootLoader();
    const api = window.AccessibilityWidget!;
    const first = api.open();
    const failed = coreScripts()[0]!;
    failed.dispatchEvent(new Event('error'));
    await expect(first).rejects.toThrow(/Failed to load/);
    void api.open().catch(() => {});
    const retry = coreScripts();
    expect(retry).toHaveLength(1);
    expect(retry[0]).not.toBe(failed);
  });

  it('drops a failed stylesheet so the retry re-adds it', async () => {
    const fab = await bootLoader();
    const errors: unknown[] = [];
    const off = window.AccessibilityWidget!.on('error', (d) => errors.push(d));
    fab.click();
    const link = cssLink()!;
    link.dispatchEvent(new Event('error'));
    expect(cssLink()).toBeNull();
    expect(errors).toEqual([
      {
        phase: 'css-load',
        url: '/accessibility-widget/accessibility-widget.min.css',
        source: 'loader',
      },
    ]);
    coreScripts()[0]!.dispatchEvent(new Event('error'));
    await flush();
    fab.click();
    expect(cssLink()).not.toBeNull();
    expect(cssLink()).not.toBe(link);
    off();
  });

  it('re-adds a failed stylesheet on the next attempt even though the core loaded', async () => {
    const fab = await bootLoader();
    const openSpy = vi.spyOn(window.AccessibilityWidgetCore!, 'open').mockImplementation(() => {});
    fab.click();
    const link = cssLink()!;
    link.dispatchEvent(new Event('error')); // only the CSS fails …
    coreScripts()[0]!.dispatchEvent(new Event('load')); // … the core loads fine
    await flush();
    expect(cssLink()).toBeNull();

    // Next click (panel closed again) and API calls re-request the stylesheet.
    fab.setAttribute('aria-expanded', 'false');
    fab.click();
    const retried = cssLink();
    expect(retried).not.toBeNull();
    expect(retried).not.toBe(link);
    // The resolved core is reused, not requested again.
    expect(coreScripts()).toHaveLength(1);

    retried!.dispatchEvent(new Event('error'));
    const opened = window.AccessibilityWidget!.open();
    expect(cssLink()).not.toBeNull();
    expect(document.head.querySelectorAll('link[data-aw-css]')).toHaveLength(1);
    cssLink()!.dispatchEvent(new Event('load'));
    await opened;
    openSpy.mockRestore();
  });

  it('keeps a stylesheet that did not fail when only the core failed', async () => {
    const fab = await bootLoader();
    fab.click();
    const link = cssLink();
    coreScripts()[0]!.dispatchEvent(new Event('error'));
    await flush();
    fab.click();
    expect(cssLink()).toBe(link);
    expect(document.head.querySelectorAll('link[data-aw-css]')).toHaveLength(1);
  });
});

describe('FAB click — toggle close path (bug #7 regression)', () => {
  it('second click when aria-expanded=true invokes core.close() instead of re-opening', async () => {
    const fab = await bootLoader();
    // Simulate a successful open: FAB declares itself expanded and the panel has a DOM node.
    fab.setAttribute('aria-expanded', 'true');
    const closeSpy = vi.spyOn(window.AccessibilityWidgetCore!, 'close');
    fab.click();
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).toHaveBeenCalledWith('loader');
    closeSpy.mockRestore();
  });
});

describe('FAB aria-expanded sync via events', () => {
  it('flips to false when the widget emits the close event', async () => {
    const fab = await bootLoader();
    fab.setAttribute('aria-expanded', 'true');
    document.dispatchEvent(new CustomEvent('accessibility-widget:close', { detail: {} }));
    expect(fab.getAttribute('aria-expanded')).toBe('false');
  });

  it('flips to true when the widget emits the open event', async () => {
    const fab = await bootLoader();
    document.dispatchEvent(
      new CustomEvent('accessibility-widget:open', { detail: { trigger: fab } }),
    );
    expect(fab.getAttribute('aria-expanded')).toBe('true');
  });
});

/** Record idle callbacks instead of running them: the core warm-up is scheduled there. */
function stubIdle(): ReturnType<typeof vi.fn> {
  const idle = vi.fn();
  vi.stubGlobal('requestIdleCallback', idle);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return idle;
}

/** A state as the core stores it: every feature key, levels and `oversized`. */
function savedByCore(on: Partial<Record<string, boolean>> = {}): WidgetState {
  return {
    features: {
      fontSize: false,
      lineHeight: false,
      letterSpacing: false,
      textSpacing: false,
      textAlign: false,
      contrast: false,
      grayscale: false,
      saturation: false,
      invertColors: false,
      dyslexiaFont: false,
      highlightLinks: false,
      pauseAnimations: false,
      hideImages: false,
      bigCursor: false,
      focusOutline: false,
      readingMask: false,
      readingGuide: false,
      tts: false,
      structureNav: false,
      ...on,
    },
    fontSizeLevel: 1,
    lineHeightLevel: 1.5,
    letterSpacingLevel: 0,
    saturationLevel: 1,
    contrastMode: 'off',
    oversized: false,
  };
}

// V1-03: initialFeatures stay in memory (nothing stored before the visitor
// changes something, § 25 TDDDG) and no longer load the core on every view.
describe('initialFeatures', () => {
  it('applies them before first paint, stores nothing and does not warm the core', async () => {
    const idle = stubIdle();
    await bootLoader({ initialFeatures: { focusOutline: true, highlightLinks: true } });
    const html = document.documentElement;
    expect(html.getAttribute('data-aw-focus')).toBe('1');
    expect(html.getAttribute('data-aw-highlight-links')).toBe('1');
    expect(localStorage.getItem('accessibility-widget')).toBeNull();
    expect(idle).not.toHaveBeenCalled();
    expect(document.querySelector('script[src*="core"]')).toBeNull();
  });

  it('getState() reports them as the state of a first visit', async () => {
    await bootLoader({ initialFeatures: { focusOutline: true } });
    expect(window.AccessibilityWidget!.getState()).toMatchObject({
      features: { focusOutline: true },
      fontSizeLevel: 1,
      contrastMode: 'off',
    });
  });

  it('still apply when only a FAB position is stored', async () => {
    await bootLoader({ initialFeatures: { grayscale: true } }, {
      fabPosition: { x: 10, y: 20 },
    } as unknown as WidgetState);
    expect(document.documentElement.getAttribute('data-aw-grayscale')).toBe('1');
    expect(window.AccessibilityWidget!.getState()?.fabPosition).toEqual({ x: 10, y: 20 });
  });

  it('give way to stored features, which stay untouched', async () => {
    const stored = savedByCore({ grayscale: true });
    await bootLoader({ initialFeatures: { focusOutline: true } }, stored);
    const html = document.documentElement;
    expect(html.hasAttribute('data-aw-grayscale')).toBe(true);
    expect(html.hasAttribute('data-aw-focus')).toBe(false);
    expect(JSON.parse(localStorage.getItem('accessibility-widget')!)).toEqual(stored);
  });
});

describe('core warm-up in idle time', () => {
  it('warms the core when the visitor saved a feature', async () => {
    const idle = stubIdle();
    await bootLoader(undefined, savedByCore({ grayscale: true }));
    expect(idle).toHaveBeenCalledTimes(1);
  });

  it('does not warm it for a state with every feature off', async () => {
    const idle = stubIdle();
    await bootLoader(undefined, savedByCore());
    expect(idle).not.toHaveBeenCalled();
  });

  // The seed a loader up to 1.5 stored has no `oversized` (V1-03).
  it('does not warm it for the initialFeatures seed a 1.5 loader stored', async () => {
    const idle = stubIdle();
    await bootLoader({ initialFeatures: { focusOutline: true } }, {
      features: { focusOutline: true },
      fontSizeLevel: 1,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'off',
    } as unknown as WidgetState);
    expect(document.documentElement.getAttribute('data-aw-focus')).toBe('1');
    expect(idle).not.toHaveBeenCalled();
  });

  // ARCH-06: 1.5 stored read aloud and structure navigation like preferences.
  it('does not warm it for read aloud or structure navigation stored by 1.5', async () => {
    const idle = stubIdle();
    await bootLoader(undefined, savedByCore({ tts: true, structureNav: true }));
    expect(idle).not.toHaveBeenCalled();
  });

  // ARCH-06: only the core applies these, so they need it after a reload.
  it.each(['readingMask', 'readingGuide', 'pauseAnimations'])(
    'warms it for %s, also from initialFeatures or a 1.5 seed',
    async (id) => {
      const idle = stubIdle();
      await bootLoader(undefined, savedByCore({ [id]: true }));
      await bootLoader({ initialFeatures: { [id]: true } });
      await bootLoader(undefined, { features: { [id]: true } } as unknown as WidgetState);
      expect(idle).toHaveBeenCalledTimes(3);
    },
  );

  it('loads the core and its stylesheet when the idle callback runs', async () => {
    const idle = stubIdle();
    await bootLoader(undefined, savedByCore({ grayscale: true }));
    (idle.mock.calls[0]![0] as () => void)();
    expect(
      document.querySelector('script[src$="accessibility-widget-core.min.js"]'),
    ).not.toBeNull();
    expect(document.querySelector('link[data-aw-css]')).not.toBeNull();
  });
});

// ARCH-03: a loader that runs in <head> applies the settings before the
// body is parsed, so before first paint; the FAB needs the body.
describe('boot while the document is still loading', () => {
  it('applies the stored settings at once and renders the FAB at DOMContentLoaded', async () => {
    resetPage(undefined, savedByCore({ grayscale: true }));
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'loading' });
    try {
      vi.resetModules();
      await import('../src/loader.js');
    } finally {
      Reflect.deleteProperty(document, 'readyState');
    }
    expect(document.documentElement.getAttribute('data-aw-grayscale')).toBe('1');
    expect(document.adoptedStyleSheets).toHaveLength(1);
    expect(document.querySelector('[data-aw-fab]')).toBeNull();

    document.dispatchEvent(new Event('DOMContentLoaded'));
    expect(document.querySelectorAll('[data-aw-fab]')).toHaveLength(1);
    // Applied once, not again with the FAB.
    expect(document.adoptedStyleSheets).toHaveLength(1);
  });
});

describe('applyPersistedPreferences — early-paint DOM attrs', () => {
  it('projects boolean feature flags onto the <html> element before the core loads', async () => {
    await bootLoader(undefined, {
      // Contrast is only projected when BOTH features.contrast=true AND
      // contrastMode is set — the loader treats them as a pair.
      features: {
        grayscale: true,
        pauseAnimations: true,
        focusOutline: true,
        contrast: true,
        fontSize: true,
      },
      fontSizeLevel: 1.4,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0.1,
      contrastMode: 'high',
    } as unknown as WidgetState);
    const html = document.documentElement;
    expect(html.hasAttribute('data-aw-grayscale')).toBe(true);
    expect(html.hasAttribute('data-aw-pause-animations')).toBe(true);
    expect(html.hasAttribute('data-aw-focus')).toBe(true);
    expect(html.getAttribute('data-aw-contrast')).toBe('high');
    expect(html.style.getPropertyValue('--aw-font-scale')).toBe('1.4');
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.4');
  });

  // PLAT-02: textSizeMode 'rem' scales the root font size instead of <body>.
  it('marks rem mode with the page root font size for textSizeMode rem', async () => {
    const stored = {
      features: { fontSize: true },
      fontSizeLevel: 1.2,
    } as unknown as WidgetState;
    await bootLoader({ textSizeMode: 'rem' }, stored);
    const html = document.documentElement;
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.2');
    expect(html.getAttribute('data-aw-font-mode')).toBe('rem');
    expect(html.style.getPropertyValue('--aw-root-fs')).not.toBe('');
    window.AccessibilityWidget!.destroy();
    expect(html.hasAttribute('data-aw-font-mode')).toBe(false);
    expect(html.style.getPropertyValue('--aw-root-fs')).toBe('');

    // Any other value is zoom mode, as in the core.
    await bootLoader({ textSizeMode: 'REM' as unknown as 'rem' }, stored);
    expect(html.getAttribute('data-aw-font-scale')).toBe('1.2');
    expect(html.hasAttribute('data-aw-font-mode')).toBe(false);
  });

  // PLAT-02: a returning visitor with everything off gets no widget
  // attribute at all, so no critical-CSS rule touches the host page.
  it('leaves <html> untouched when the persisted state has every feature off', async () => {
    await bootLoader(undefined, {
      features: { grayscale: false, fontSize: false },
      fontSizeLevel: 1.4,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'high',
    } as unknown as WidgetState);
    const html = document.documentElement;
    expect(Array.from(html.attributes).filter((a) => a.name.startsWith('data-aw-'))).toEqual([]);
    expect(html.style.getPropertyValue('--aw-font-scale')).toBe('');
  });
});

// ARCH-11: the loader checks the stored state with the core's code
// (shared/state.ts) before it applies anything or hands it out.
describe('stored state, validated like the core', () => {
  const dataAttrs = (): string[] =>
    Array.from(document.documentElement.attributes, (a) => a.name).filter((n) =>
      n.startsWith('data-aw-'),
    );

  it('applies no level or contrast mode outside its steps', async () => {
    await bootLoader(undefined, {
      features: { fontSize: true, letterSpacing: true, contrast: true },
      fontSizeLevel: 1.3,
      letterSpacingLevel: 0.3,
      contrastMode: 'sepia',
    } as unknown as WidgetState);
    expect(dataAttrs()).toEqual([]);
    expect(document.documentElement.hasAttribute('style')).toBe(false);
  });

  it('renders the FAB and applies nothing for stored JSON that does not parse', async () => {
    const fab = await bootLoader(undefined, '{not json');
    expect(fab.isConnected).toBe(true);
    expect(dataAttrs()).toEqual([]);
    expect(window.AccessibilityWidget!.getState()).toBeNull();
  });

  it('getState() returns the state the core reads, not the stored JSON', async () => {
    await bootLoader(undefined, {
      features: { grayscale: 1, tts: true, bogus: true },
      fontSizeLevel: '1.2',
      letterSpacingLevel: 0.1,
      locale: 'xx',
      fabCorner: 'middle',
      injected: '<img>',
    } as unknown as WidgetState);
    const state = window.AccessibilityWidget!.getState()!;
    expect(state).toEqual(window.AccessibilityWidgetCore!.getState());
    expect(state.features).toMatchObject({ grayscale: true, tts: false });
    expect(state.features).not.toHaveProperty('bogus');
    expect(state).toMatchObject({ fontSizeLevel: 1, letterSpacingLevel: 0.12 });
    for (const key of ['locale', 'fabCorner', 'injected']) expect(state).not.toHaveProperty(key);
  });
});

// ARCH-11: storage key and corner resolved by the core's rules (shared/config.ts).
describe('config resolved like the core', () => {
  it('reads the storage key the core writes: trimmed, a blank one as the default', async () => {
    stubIdle();
    for (const storageKey of ['  accessibility-widget ', ' ']) {
      await bootLoader({ storageKey }, savedByCore({ grayscale: true }));
      expect(document.documentElement.getAttribute('data-aw-grayscale')).toBe('1');
    }
  });

  it('puts the FAB in the default corner for an unknown position, as the panel does', async () => {
    const fab = await bootLoader({ position: 'middle' as never });
    expect(fab.className).toBe('aw-fab aw-fab--bottom-right');
  });
});

describe('FAB drag (config.draggableFab)', () => {
  function stubLayout(el: HTMLElement, initialX = 20, initialY = 20, size = 48): void {
    // jsdom has no layout — stub getBoundingClientRect to read the CSS vars
    // the loader writes via setFabPos, falling back to the initial anchor.
    el.getBoundingClientRect = () => {
      const xVar = parseFloat(el.style.getPropertyValue('--aw-fab-x'));
      const yVar = parseFloat(el.style.getPropertyValue('--aw-fab-y'));
      const x = Number.isFinite(xVar) ? xVar : initialX;
      const y = Number.isFinite(yVar) ? yVar : initialY;
      return {
        left: x,
        top: y,
        right: x + size,
        bottom: y + size,
        width: size,
        height: size,
        x,
        y,
        toJSON: () => ({}),
      } as DOMRect;
    };

    el.setPointerCapture = () => {};

    el.releasePointerCapture = () => {};
  }

  it('is inert by default (no drag-style attributes set)', async () => {
    const fab = await bootLoader({});
    expect(fab.style.touchAction || '').toBe('');
    expect(fab.style.cursor || '').toBe('');
  });

  it('when enabled, sets touch-action and cursor to prepare pointer drag', async () => {
    const fab = await bootLoader({ draggableFab: true });
    expect(fab.style.touchAction).toBe('none');
    expect(fab.style.cursor).toBe('grab');
  });

  it('Shift+ArrowRight moves 10 px and persists fabPosition', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    const fab = await bootLoader({ draggableFab: true });
    stubLayout(fab, 20, 20);

    fab.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }),
    );
    const stored = JSON.parse(localStorage.getItem('accessibility-widget')!) as {
      fabPosition?: { x: number; y: number };
    };
    expect(stored.fabPosition?.x).toBe(30); // 20 + 10
    expect(stored.fabPosition?.y).toBe(20);
    expect(fab.getAttribute('data-aw-fab-pos')).toBe('custom');
  });

  it('applies a persisted fabPosition on boot', async () => {
    const fab = await bootLoader({ draggableFab: true }, {
      features: {},
      fontSizeLevel: 1,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'off',
      fabPosition: { x: 200, y: 150 },
    } as unknown as WidgetState);
    expect(fab.getAttribute('data-aw-fab-pos')).toBe('custom');
    expect(fab.style.getPropertyValue('--aw-fab-x')).toBe('200px');
    expect(fab.style.getPropertyValue('--aw-fab-y')).toBe('150px');
  });

  it('setPosition({ x, y }) moves the FAB and persists', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    const fab = await bootLoader({ draggableFab: true });
    await withCore(() => window.AccessibilityWidget!.setPosition({ x: 300, y: 400 }));
    expect(fab.style.getPropertyValue('--aw-fab-x')).toBe('300px');
    expect(fab.style.getPropertyValue('--aw-fab-y')).toBe('400px');
    const stored = JSON.parse(localStorage.getItem('accessibility-widget')!) as {
      fabPosition?: { x: number; y: number };
    };
    expect(stored.fabPosition).toEqual({ x: 300, y: 400 });
  });

  it('setPosition(null) resets to config-anchor and clears persisted state', async () => {
    const fab = await bootLoader({ draggableFab: true }, {
      features: {},
      fontSizeLevel: 1,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'off',
      fabPosition: { x: 200, y: 150 },
    } as unknown as WidgetState);
    await withCore(() => window.AccessibilityWidget!.setPosition(null));
    expect(fab.hasAttribute('data-aw-fab-pos')).toBe(false);
    expect(fab.style.getPropertyValue('--aw-fab-x')).toBe('');
    const stored = JSON.parse(localStorage.getItem('accessibility-widget')!) as {
      fabPosition?: unknown;
    };
    expect(stored.fabPosition).toBeUndefined();
  });

  // A11Y-11: the corner chosen in the panel's position control.
  it('renders the FAB in the corner chosen in the panel', async () => {
    const fab = await bootLoader({ position: 'bottom-right' }, {
      fabCorner: 'top-left',
    } as WidgetState);
    expect(fab.className).toBe('aw-fab aw-fab--top-left');
  });

  it('ignores an invalid stored corner', async () => {
    const fab = await bootLoader({ position: 'bottom-left' }, {
      fabCorner: 'top-left evil',
    } as unknown as WidgetState);
    expect(fab.className).toBe('aw-fab aw-fab--bottom-left');
  });

  it('setPosition(null) also drops a chosen corner', async () => {
    const fab = await bootLoader({}, { fabCorner: 'top-left' } as WidgetState);
    await withCore(() => window.AccessibilityWidget!.setPosition(null));
    expect(fab.className).toBe('aw-fab aw-fab--bottom-right');
    expect(JSON.parse(localStorage.getItem('accessibility-widget')!).fabCorner).toBeUndefined();
  });

  // ARCH-07: reset() goes through the core and resets in place.
  it('reset() clears the settings and the dragged panel position without a reload', async () => {
    await bootLoader(undefined, savedByCore({ grayscale: true }));
    expect(document.documentElement.hasAttribute('data-aw-grayscale')).toBe(true);
    localStorage.setItem('accessibility-widget-pos', JSON.stringify({ x: 1, y: 2 }));
    const reload = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({ reload } as unknown as Location);
    const resets: unknown[] = [];
    const off = window.AccessibilityWidget!.on('reset', (d) => resets.push(d));
    try {
      await withCore(() => window.AccessibilityWidget!.reset());
    } finally {
      off();
      vi.restoreAllMocks();
    }
    expect(reload).not.toHaveBeenCalled();
    expect(resets).toEqual([{ source: 'api' }]);
    expect(localStorage.getItem('accessibility-widget')).toBeNull();
    expect(localStorage.getItem('accessibility-widget-pos')).toBeNull();
    expect(document.documentElement.hasAttribute('data-aw-grayscale')).toBe(false);
  });

  it('setPosition() with non-finite coords is a no-op (silently rejected)', async () => {
    const fab = await bootLoader({ draggableFab: true });
    await withCore(() => window.AccessibilityWidget!.setPosition({ x: NaN, y: 50 }));
    expect(fab.hasAttribute('data-aw-fab-pos')).toBe(false);
  });
});

describe('public API — AccessibilityWidget global', () => {
  it('attaches set, reset, applyProfile, setLocale, setPosition, getState, on', async () => {
    await bootLoader();
    const api = window.AccessibilityWidget!;
    for (const fn of [
      'open',
      'close',
      'reset',
      'set',
      'applyProfile',
      'setLocale',
      'setPosition',
      'getState',
      'on',
    ] as const) {
      expect(typeof api[fn]).toBe('function');
    }
  });

  it('getState reflects the persisted state', async () => {
    await bootLoader(undefined, {
      features: { grayscale: true },
      fontSizeLevel: 1,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'off',
    } as unknown as WidgetState);
    expect(window.AccessibilityWidget!.getState()?.features.grayscale).toBe(true);
  });

  // A second loader tag (CMS plugin + manual snippet) must not replace the
  // API: its own core promise and Trusted Types policy would collide.
  it('leaves the first copy in charge when a second loader runs', async () => {
    await bootLoader();
    const api = window.AccessibilityWidget;
    vi.resetModules();
    await import('../src/loader.js');
    expect(window.AccessibilityWidget).toBe(api);
    expect(document.querySelectorAll('[data-aw-fab]')).toHaveLength(1);
  });

  // SEC-02, PLAT-11: a second copy calls the first copy's mount(), read
  // from the global. Markup can stand in for that global but never makes
  // a function: <form id="AccessibilityWidget"><input name="mount">.
  it('leaves a second copy inert when markup stands in for the API', async () => {
    resetPage();
    const form = document.createElement('form');
    form.id = 'AccessibilityWidget';
    form.append(Object.assign(document.createElement('input'), { name: 'mount' }));
    document.body.append(form);
    window.__accessibilityWidgetLoaded = true;
    (window as unknown as Record<string, unknown>).AccessibilityWidget = form;
    try {
      vi.resetModules();
      await expect(import('../src/loader.js')).resolves.toBeDefined();
      expect(document.querySelector('[data-aw-fab]')).toBeNull();
      expect(window.AccessibilityWidget).toBe(form);
    } finally {
      Reflect.deleteProperty(window, 'AccessibilityWidget');
    }
  });

  // So can a prototype-pollution bug elsewhere on the page, which window
  // inherits: no flag either.
  it('boots although a polluted Object.prototype carries the load flag', async () => {
    resetPage();
    Reflect.deleteProperty(window, '__accessibilityWidgetLoaded');
    const proto = Object.prototype as Record<string, unknown>;
    proto.__accessibilityWidgetLoaded = true;
    try {
      expect(window.__accessibilityWidgetLoaded).toBe(true);
      vi.resetModules();
      await import('../src/loader.js');
    } finally {
      delete proto.__accessibilityWidgetLoaded;
    }
    expect(document.querySelector('[data-aw-fab]')).not.toBeNull();
    expect(typeof window.AccessibilityWidget?.mount).toBe('function');
    expect(Object.prototype.hasOwnProperty.call(window, '__accessibilityWidgetLoaded')).toBe(true);
  });

  // Markup can define the load flag too: <a id="__accessibilityWidgetLoaded">.
  it('boots although markup defines the load flag', async () => {
    document.body.replaceChildren();
    window.AccessibilityWidgetConfig = undefined;
    (window as unknown as Record<string, unknown>).__accessibilityWidgetLoaded =
      document.createElement('a');
    vi.resetModules();
    await import('../src/loader.js');
    expect(document.querySelector('[data-aw-fab]')).not.toBeNull();
    expect(window.__accessibilityWidgetLoaded).toBe(true);
  });
});

describe('keyboard shortcut (configurable, disableable)', () => {
  /**
   * We drive the handler with a synthetic KeyboardEvent on `document` —
   * the loader registers a document-level listener so the shortcut works
   * from anywhere on the page, not just when focus is on the FAB.
   * `code` defaults to the US-layout key of a Latin letter, like a browser.
   */
  function press(
    key: string,
    mods: { alt?: boolean; ctrl?: boolean; shift?: boolean; meta?: boolean } = {},
    code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : '',
  ): KeyboardEvent {
    const ev = new KeyboardEvent('keydown', {
      key,
      code,
      altKey: mods.alt ?? false,
      ctrlKey: mods.ctrl ?? false,
      shiftKey: mods.shift ?? false,
      metaKey: mods.meta ?? false,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(ev);
    return ev;
  }

  it('fires the default Alt+Shift+K combo and preventDefault()s the event', async () => {
    const fab = await bootLoader();
    const spy = vi.spyOn(fab, 'click');
    const ev = press('K', { alt: true, shift: true });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
  });

  // ARCH-05: Ctrl+Alt+A is VoiceOver's "read all" (VO = Control+Option).
  it('no longer reacts to the 1.5 default Ctrl+Alt+A', async () => {
    const fab = await bootLoader();
    const spy = vi.spyOn(fab, 'click');
    press('a', { ctrl: true, alt: true });
    expect(spy).not.toHaveBeenCalled();
  });

  it('ignores plain k (no modifiers)', async () => {
    const fab = await bootLoader();
    const spy = vi.spyOn(fab, 'click');
    press('k');
    expect(spy).not.toHaveBeenCalled();
  });

  it('matches by physical key when the layout changes the character', async () => {
    const fab = await bootLoader();
    const spy = vi.spyOn(fab, 'click');
    // macOS: Option+Shift+K types the Apple logo; Russian layout: "Л".
    press('', { alt: true, shift: true }, 'KeyK');
    press('Л', { alt: true, shift: true }, 'KeyK');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('still matches by character on a layout that moves the letter', async () => {
    const fab = await bootLoader({ keyboardShortcut: 'alt+shift+a' });
    const spy = vi.spyOn(fab, 'click');
    // AZERTY: the key labelled A sits where QWERTY has Q.
    press('A', { alt: true, shift: true }, 'KeyQ');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('requires exact modifier match — Ctrl+Alt+Shift+K does NOT trigger alt+shift+k', async () => {
    const fab = await bootLoader();
    const spy = vi.spyOn(fab, 'click');
    press('K', { ctrl: true, alt: true, shift: true });
    expect(spy).not.toHaveBeenCalled();
  });

  it('keeps an explicit ctrl+alt+a working (backwards compatibility)', async () => {
    const fab = await bootLoader({ keyboardShortcut: 'ctrl+alt+a' });
    const spy = vi.spyOn(fab, 'click');
    press('K', { alt: true, shift: true });
    expect(spy).not.toHaveBeenCalled();
    press('a', { ctrl: true, alt: true });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('never swallows AltGr characters: Ctrl+Alt combos match by character only', async () => {
    const fab = await bootLoader({ keyboardShortcut: 'ctrl+alt+a' });
    const spy = vi.spyOn(fab, 'click');
    // Windows reports AltGr as Ctrl+Alt: AltGr+A types "ą" on a Polish keyboard.
    const ev = press('ą', { ctrl: true, alt: true }, 'KeyA');
    expect(spy).not.toHaveBeenCalled();
    expect(ev.defaultPrevented).toBe(false);
  });

  it('respects a custom shortcut string', async () => {
    const fab = await bootLoader({ keyboardShortcut: 'alt+shift+a' });
    const spy = vi.spyOn(fab, 'click');
    // Default (alt+shift+k) must NOT work anymore.
    press('K', { alt: true, shift: true });
    expect(spy).not.toHaveBeenCalled();
    // Custom combo DOES work.
    press('A', { alt: true, shift: true });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('accepts an F-key with no modifiers', async () => {
    const fab = await bootLoader({ keyboardShortcut: 'F2' });
    const spy = vi.spyOn(fab, 'click');
    press('F2', {}, 'F2');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('ignores keydown events without a key (browser autofill)', async () => {
    const fab = await bootLoader();
    const spy = vi.spyOn(fab, 'click');
    const ev = new Event('keydown', { bubbles: true });
    expect(() => document.dispatchEvent(ev)).not.toThrow();
    expect(spy).not.toHaveBeenCalled();
  });

  // Regression: a combo without a letter or digit has no code, and an
  // autofill event has none either, so undefined === undefined matched and
  // picking an autofill suggestion opened the panel.
  it('ignores keydown events without a key for a shortcut without a code', async () => {
    for (const key of ['F2', 'Escape']) {
      const fab = await bootLoader({ keyboardShortcut: key.toLowerCase() });
      const spy = vi.spyOn(fab, 'click');
      document.dispatchEvent(new Event('keydown', { bubbles: true }));
      expect(spy, key).not.toHaveBeenCalled();
      press(key, {}, key);
      expect(spy, key).toHaveBeenCalledTimes(1);
    }
  });

  it('disables the shortcut when keyboardShortcut is false', async () => {
    const fab = await bootLoader({ keyboardShortcut: false });
    const spy = vi.spyOn(fab, 'click');
    press('K', { alt: true, shift: true });
    press('F2');
    expect(spy).not.toHaveBeenCalled();
    expect(fab.hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(fab.title).toBe('');
  });

  it('falls back to no-shortcut on invalid strings and warns when debug=true', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fab = await bootLoader({ keyboardShortcut: 'alt+', debug: true });
    const spy = vi.spyOn(fab, 'click');
    press('K', { alt: true, shift: true });
    expect(spy).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('keyboardShortcut'));
    warn.mockRestore();
  });

  // A11Y-11: the shortcuts are discoverable, not only documented.
  it('exposes the shortcut as aria-keyshortcuts and tooltip', async () => {
    const fab = await bootLoader();
    expect(fab.getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+K');
    expect(fab.title).toBe('Alt+Shift+K');
    const custom = await bootLoader({ keyboardShortcut: 'ctrl+alt+a' });
    expect(custom.getAttribute('aria-keyshortcuts')).toBe('Control+Alt+A');
    const fKey = await bootLoader({ keyboardShortcut: 'f2' });
    expect(fKey.getAttribute('aria-keyshortcuts')).toBe('F2');
  });

  it('adds the FAB drag keys to the tooltip when the FAB is draggable', async () => {
    const fab = await bootLoader({ draggableFab: true });
    expect(fab.title).toBe('Alt+Shift+K, Shift+←↑→↓');
    expect(fab.getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+K');
  });
});

describe('strict CSP (SEC-02, SEC-07)', () => {
  const htmlVar = (name: string): string =>
    document.documentElement.style.getPropertyValue('--aw-' + name);

  it('sets configured values as custom properties on <html>', async () => {
    await bootLoader({
      primaryColor: 'oklch(0.5 0.2 250)',
      zIndex: 9999,
      offset: { x: 40, y: -8 },
      hideOnPrint: false,
    });
    expect(htmlVar('primary')).toBe('oklch(0.5 0.2 250)');
    expect(htmlVar('z')).toBe('9999');
    expect(htmlVar('ox')).toBe('40');
    expect(htmlVar('oy')).toBe('-8');
    expect(htmlVar('print')).toBe('flex');
  });

  it('leaves <html> without a style attribute for a default embed', async () => {
    await bootLoader();
    expect(document.documentElement.hasAttribute('style')).toBe(false);
  });

  // SEC-07: the colour used to be interpolated into the stylesheet.
  it('drops malformed and non-finite values, so the CSS defaults apply', async () => {
    await bootLoader({
      primaryColor: 'red}body{display:none',
      zIndex: Number.NaN,
      offset: { x: Number.POSITIVE_INFINITY, y: '12' as unknown as number },
      hideOnPrint: true,
    });
    for (const name of ['primary', 'z', 'ox', 'oy', 'print']) expect(htmlVar(name)).toBe('');
  });

  // SEC-07: a custom property takes any balanced value, and a set but
  // invalid one does not fall back to the CSS default.
  it.each(['url(/beacon.png)', 'notacolor', '12'])(
    'sets no --aw-primary for %s, which is no colour',
    async (primaryColor) => {
      await bootLoader({ primaryColor });
      expect(htmlVar('primary')).toBe('');
      expect(document.documentElement.hasAttribute('style')).toBe(false);
    },
  );

  // SEC-07: a substitution function is valid at parse time for any
  // property, so CSS.supports('color') accepts it whatever its arguments;
  // an escape spells var() too.
  it.each([
    'var(--x,url(/aw-beacon.png))',
    'var(--x,notacolor)',
    'v\\61r(--x,url(/p.png))',
    'env(x,url(/p.png))',
  ])('sets no --aw-primary for %s, a substitution function', async (primaryColor) => {
    expect(CSS.supports('color', primaryColor)).toBe(true);
    await bootLoader({ primaryColor });
    expect(htmlVar('primary')).toBe('');
    expect(document.documentElement.hasAttribute('style')).toBe(false);
  });

  it('falls back to a <style> with the loader nonce without constructable stylesheets', async () => {
    // Before Chromium 99 adoptedStyleSheets was a frozen array.
    Object.defineProperty(document, 'adoptedStyleSheets', {
      configurable: true,
      get: () => Object.freeze([]),
      set: () => {},
    });
    try {
      await bootLoader(undefined, undefined, undefined, 'r4nd0m');
      const style = document.getElementById('aw-critical-css') as HTMLStyleElement;
      expect(style.textContent).toBe(CRITICAL_CSS);
      expect(style.nonce).toBe('r4nd0m');
    } finally {
      Reflect.deleteProperty(document, 'adoptedStyleSheets');
    }
  });

  it('passes the loader nonce to the core script and the stylesheet link', async () => {
    const fab = await bootLoader(undefined, undefined, undefined, 'r4nd0m');
    fab.click();
    expect(coreScripts()[0]!.nonce).toBe('r4nd0m');
    expect(cssLink()!.nonce).toBe('r4nd0m');
  });

  it('adds no nonce when the loader tag has none', async () => {
    const fab = await bootLoader();
    fab.click();
    expect(coreScripts()[0]!.nonce).toBe('');
  });

  // DOM clobbering: two <a id="AccessibilityWidgetConfig"> make the global an
  // HTMLCollection; its named item corePath stringifies to the injected href.
  it('ignores a clobbered config instead of loading its corePath with the nonce', async () => {
    const box = document.createElement('div');
    box.innerHTML =
      '<a id="AccessibilityWidgetConfig"></a>' +
      '<a id="corePath" href="https://evil.example/x.js"></a>' +
      '<a id="cssPath" href="https://evil.example/x.css"></a>';
    const clobbered = box.getElementsByTagName('a') as unknown as WidgetConfig;
    const fab = await bootLoader(clobbered, undefined, undefined, 'r4nd0m');
    fab.click();
    const added = Array.from(document.head.querySelectorAll('script[src], link[href]'));
    expect(added.map((n) => n.getAttribute('src') ?? n.getAttribute('href'))).toEqual([
      '/accessibility-widget/accessibility-widget.min.css',
      '/accessibility-widget/accessibility-widget-core.min.js',
    ]);
    expect(coreScripts()[0]!.nonce).toBe('r4nd0m');
  });

  // An injected <img name="currentScript"> shadows document.currentScript
  // (document named properties override built-ins); the loader must not
  // derive its asset directory from that element's src.
  it('ignores a clobbered document.currentScript when deriving the core URL', async () => {
    const img = document.createElement('img');
    img.src = 'https://evil.example/accessibility-widget-loader.min.js';
    Object.defineProperty(document, 'currentScript', { configurable: true, get: () => img });
    try {
      const fab = await bootLoader(undefined, undefined, undefined, undefined);
      fab.click();
    } finally {
      Reflect.deleteProperty(document, 'currentScript');
    }
    expect(coreScripts().map((s) => s.getAttribute('src'))).toEqual([
      '/accessibility-widget/accessibility-widget-core.min.js',
    ]);
  });

  // A prototype-pollution bug elsewhere on the page must not supply the URL
  // that receives the nonce: only own properties of the config count.
  it('ignores config values inherited from a polluted Object.prototype', async () => {
    const proto = Object.prototype as Record<string, unknown>;
    proto.corePath = 'https://evil.example/x.js';
    proto.cssPath = 'https://evil.example/x.css';
    let fab: HTMLButtonElement;
    try {
      fab = await bootLoader({ position: 'top-left' }, undefined, undefined, 'r4nd0m');
    } finally {
      delete proto.corePath;
      delete proto.cssPath;
    }
    fab.click();
    expect(coreScripts()[0]!.getAttribute('src')).toBe(
      '/accessibility-widget/accessibility-widget-core.min.js',
    );
    expect(cssLink()!.getAttribute('href')).toBe(
      '/accessibility-widget/accessibility-widget.min.css',
    );
    expect(fab.className).toContain('aw-fab--top-left');
  });
});

describe('Trusted Types (SEC-02)', () => {
  const CORE_URL = '/accessibility-widget/accessibility-widget-core.min.js';
  type Rules = { createScriptURL(url: string): string };
  const tt = window as unknown as { trustedTypes?: { createPolicy(n: string, r: Rules): unknown } };

  afterEach(() => {
    delete tt.trustedTypes;
  });

  /** A trustedTypes stand-in whose policies wrap URLs like TrustedScriptURL. */
  function fakeTrustedTypes(refuse = false) {
    const createPolicy = vi.fn((name: string, rules: Rules) => {
      if (refuse) throw new TypeError(`Policy "${name}" disallowed`);
      return { createScriptURL: (url: string) => ({ toString: () => rules.createScriptURL(url) }) };
    });
    tt.trustedTypes = { createPolicy };
    return createPolicy;
  }

  function collectErrors(): unknown[] {
    const errors: unknown[] = [];
    const off = window.AccessibilityWidget!.on('error', (d) => errors.push(d));
    onTestFinished(off);
    return errors;
  }

  it('assigns the core URL through the "accessibility-widget" policy', async () => {
    const createPolicy = fakeTrustedTypes();
    const fab = await bootLoader();
    fab.click();
    expect(createPolicy).toHaveBeenCalledTimes(1);
    expect(createPolicy.mock.calls[0]![0]).toBe('accessibility-widget');
    expect(coreScripts()[0]!.getAttribute('src')).toBe(CORE_URL);
  });

  it('lets the policy vouch for the computed core URL only', async () => {
    const createPolicy = fakeTrustedTypes();
    (await bootLoader()).click();
    const rules = createPolicy.mock.calls[0]![1];
    expect(rules.createScriptURL(CORE_URL)).toBe(CORE_URL);
    expect(() => rules.createScriptURL('https://evil.example/x.js')).toThrow(TypeError);
  });

  it('creates the policy once, also across a retry', async () => {
    const createPolicy = fakeTrustedTypes();
    const fab = await bootLoader();
    fab.click();
    coreScripts()[0]!.dispatchEvent(new Event('error'));
    await flush();
    fab.click();
    expect(coreScripts()).toHaveLength(1);
    expect(createPolicy).toHaveBeenCalledTimes(1);
  });

  it('reports a refused policy name and falls back to the plain URL', async () => {
    const createPolicy = fakeTrustedTypes(true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fab = await bootLoader({ debug: true });
    const errors = collectErrors();
    fab.click();
    expect(errors).toEqual([{ phase: 'trusted-types', url: CORE_URL, source: 'loader' }]);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Trusted Types'),
      expect.any(TypeError),
    );
    expect(coreScripts()[0]!.getAttribute('src')).toBe(CORE_URL);
    // Not retried: the page's trusted-types directive does not change.
    coreScripts()[0]!.dispatchEvent(new Event('error'));
    await flush();
    fab.click();
    expect(createPolicy).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('fails like a load error when the page enforces Trusted Types without the policy', async () => {
    fakeTrustedTypes(true);
    const proto = HTMLScriptElement.prototype;
    const src = Object.getOwnPropertyDescriptor(proto, 'src')!;
    Object.defineProperty(proto, 'src', {
      ...src,
      set() {
        throw new TypeError('This document requires TrustedScriptURL assignment.');
      },
    });
    try {
      const fab = await bootLoader();
      const errors = collectErrors();
      await expect(window.AccessibilityWidget!.open()).rejects.toThrow(TypeError);
      expect(errors).toEqual([
        { phase: 'trusted-types', url: CORE_URL, source: 'loader' },
        { phase: 'core-load', url: CORE_URL, source: 'loader' },
      ]);
      expect(coreScripts()).toHaveLength(0);
      // No cached rejection: the next click tries again and clears its busy state.
      fab.click();
      await flush();
      expect(errors).toHaveLength(3);
      expect(fab.hasAttribute('aria-busy')).toBe(false);
    } finally {
      Object.defineProperty(proto, 'src', src);
    }
  });
});

describe('destroy() and mount() (PLAT-11)', () => {
  const html = document.documentElement;
  /** What the widget can leave behind: <html>, <head>, <body>, adopted sheets. */
  const snapshot = (): unknown => ({
    html: Array.from(html.attributes, (a) => `${a.name}=${a.value}`),
    head: document.head.innerHTML,
    body: document.body.innerHTML,
    sheets: document.adoptedStyleSheets.length,
  });
  const CONFIG: WidgetConfig = {
    primaryColor: '#123456',
    zIndex: 7,
    offset: { x: 3, y: 4 },
    hideOnPrint: false,
  };
  const STATE = {
    ...savedByCore({ grayscale: true, fontSize: true, readingMask: true }),
    fontSizeLevel: 1.4,
  };

  /** Load the core and the stylesheet the loader requested. */
  async function arrive(): Promise<void> {
    coreScripts()[0]?.dispatchEvent(new Event('load'));
    cssLink()?.dispatchEvent(new Event('load'));
    await flush();
  }

  it('leaves the page as it was before the loader ran', async () => {
    resetPage(CONFIG, STATE);
    document.body.append(Object.assign(document.createElement('main'), { textContent: 'Host' }));
    const before = snapshot();
    vi.resetModules();
    await import('../src/loader.js');
    const fab = document.querySelector<HTMLButtonElement>('[data-aw-fab]')!;
    fab.click();
    await arrive();
    expect(document.getElementById('aw-panel')).not.toBeNull();
    expect(document.querySelector('.aw-reading-mask')).not.toBeNull();
    expect(snapshot()).not.toEqual(before);

    const closed = vi.fn();
    const off = window.AccessibilityWidget!.on('close', closed);
    window.AccessibilityWidget!.destroy();
    off();
    expect(snapshot()).toEqual(before);
    expect(closed).toHaveBeenCalledTimes(1);
    // The settings stay stored.
    expect(window.AccessibilityWidget!.getState()?.features.grayscale).toBe(true);
  });

  it('removes its listeners: the shortcut opens nothing any more', async () => {
    await bootLoader();
    window.AccessibilityWidget!.destroy();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'K', code: 'KeyK', altKey: true, shiftKey: true }),
    );
    expect(coreScripts()).toHaveLength(0);
    expect(document.querySelector('[data-aw-fab]')).toBeNull();
  });

  it('mounts again with the settings stored by then, once however often it is called', async () => {
    await bootLoader(CONFIG, STATE);
    const api = window.AccessibilityWidget!;
    api.destroy();
    api.destroy();
    localStorage.setItem(
      'accessibility-widget',
      JSON.stringify(savedByCore({ invertColors: true })),
    );
    api.mount();
    api.mount();
    expect(document.querySelectorAll('[data-aw-fab]')).toHaveLength(1);
    expect(document.adoptedStyleSheets).toHaveLength(1);
    expect(html.getAttribute('data-aw-invert')).toBe('1');
    expect(html.hasAttribute('data-aw-grayscale')).toBe(false);
    expect(html.style.getPropertyValue('--aw-primary')).toBe('#123456');
  });

  it('mounts again when the loader script runs once more', async () => {
    await bootLoader();
    const api = window.AccessibilityWidget!;
    api.destroy();
    vi.resetModules();
    await import('../src/loader.js');
    expect(window.AccessibilityWidget).toBe(api);
    expect(document.querySelectorAll('[data-aw-fab]')).toHaveLength(1);
  });

  it.each([
    ['open', (api: AwApi) => api.open()],
    ['set', (api: AwApi) => api.set('grayscale', true)],
    ['applyProfile', (api: AwApi) => api.applyProfile('easierToOperate')],
    ['setLocale', (api: AwApi) => api.setLocale('fr')],
  ])('%s() mounts a destroyed widget first', async (_name, call) => {
    await bootLoader();
    const api = window.AccessibilityWidget!;
    api.destroy();
    const done = call(api);
    expect(document.querySelector('[data-aw-fab]')).not.toBeNull();
    await arrive();
    await done;
  });

  it('has a core that arrives after destroy() undo its effects and open nothing', async () => {
    const fab = await bootLoader(undefined, STATE);
    const core = window.AccessibilityWidgetCore!;
    const open = vi.spyOn(core, 'open');
    const set = vi.spyOn(core, 'set');
    const destroy = vi.spyOn(core, 'destroy');
    const api = window.AccessibilityWidget!;
    fab.click();
    const opened = api.open();
    const changed = api.set('invertColors', true);
    const script = coreScripts()[0]!;
    api.destroy();
    // Still loading: a removed script would run anyway, so its onload removes it.
    expect(script.isConnected).toBe(true);
    script.dispatchEvent(new Event('load'));
    await Promise.all([opened, changed]);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(script.isConnected).toBe(false);
    expect(await api.applyProfile('easierToOperate').then(() => 'mounted')).toBe('mounted');
    open.mockRestore();
    set.mockRestore();
    destroy.mockRestore();
  });

  it('removes the <style> fallback where constructable sheets are missing', async () => {
    resetPage(); // destroys the previous test's loader while it can
    const adopted = Object.getOwnPropertyDescriptor(Document.prototype, 'adoptedStyleSheets');
    Object.defineProperty(Document.prototype, 'adoptedStyleSheets', {
      configurable: true,
      get: () => undefined,
    });
    try {
      await bootLoader();
      expect(document.getElementById('aw-critical-css')).not.toBeNull();
      window.AccessibilityWidget!.destroy();
      expect(document.getElementById('aw-critical-css')).toBeNull();
    } finally {
      if (adopted) Object.defineProperty(Document.prototype, 'adoptedStyleSheets', adopted);
    }
  });
});

describe('re-attached after the host replaces <body> (PLAT-11)', () => {
  const html = document.documentElement;

  /** Queue animation frames: `run()` runs the due ones, `count()` tells how many were asked for. */
  function stubFrames(): { run(): void; count(): number } {
    const queue = new Map<number, FrameRequestCallback>();
    let id = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      queue.set(++id, cb);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (handle: number) => queue.delete(handle));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    return {
      run() {
        const due = [...queue.values()];
        queue.clear();
        due.forEach((cb) => cb(0));
      },
      count: () => id,
    };
  }

  /** The observer's records, then the frame it asked for, then any records that left. */
  async function nextFrame(frames: { run(): void }): Promise<void> {
    await flush();
    frames.run();
    await flush();
  }

  /** A new <body> in place of the current one, as Turbo Drive does. */
  function replaceBody(): HTMLElement {
    const body = document.createElement('body');
    body.append(Object.assign(document.createElement('main'), { textContent: 'Next page' }));
    document.body.replaceWith(body);
    return body;
  }

  it('puts the same FAB into a new <body>, once for many changes, without triggering itself', async () => {
    const frames = stubFrames();
    const fab = await bootLoader();
    replaceBody();
    const body = replaceBody();
    expect(fab.isConnected).toBe(false);
    await nextFrame(frames);
    expect(body.lastChild).toBe(fab);
    expect(frames.count()).toBe(1);
    // Watching the new <body>: emptied as htmx swaps it.
    body.replaceChildren();
    await nextFrame(frames);
    expect(body.lastChild).toBe(fab);
    expect(frames.count()).toBe(2);
  });

  it('changes nothing while the FAB is in place', async () => {
    const frames = stubFrames();
    const fab = await bootLoader();
    document.body.append(document.createElement('div'));
    await nextFrame(frames);
    expect(frames.count()).toBe(1);
    expect(document.querySelectorAll('[data-aw-fab]')).toHaveLength(1);
    expect(fab.isConnected).toBe(true);
  });

  it("puts back what Astro's swap resets on <html> and drops from <head>", async () => {
    const frames = stubFrames();
    const fab = await bootLoader(
      { primaryColor: '#123456' },
      savedByCore({ grayscale: true, readingMask: true }),
    );
    fab.click();
    coreScripts()[0]!.dispatchEvent(new Event('load'));
    cssLink()!.dispatchEvent(new Event('load'));
    await flush();
    const panel = document.getElementById('aw-panel')!;
    const mask = document.querySelector('.aw-reading-mask')!;
    expect(panel).not.toBeNull();

    // swapRootAttributes, swapHeadElements, swapBodyElement.
    for (const a of Array.from(html.attributes)) html.removeAttribute(a.name);
    html.setAttribute('lang', 'en');
    document.head.replaceChildren();
    const body = replaceBody();
    await nextFrame(frames);
    expect(fab.parentNode).toBe(body);
    expect(fab.nextSibling).toBe(panel);
    expect(mask.parentNode).toBe(body);
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
    expect(html.style.getPropertyValue('--aw-primary')).toBe('#123456');
    expect(cssLink()).not.toBeNull();
    expect(document.adoptedStyleSheets).toHaveLength(1);
    expect(frames.count()).toBe(1);
  });

  it('puts the <style> fallback back into <head>', async () => {
    resetPage();
    const frames = stubFrames();
    const adopted = Object.getOwnPropertyDescriptor(Document.prototype, 'adoptedStyleSheets');
    Object.defineProperty(Document.prototype, 'adoptedStyleSheets', {
      configurable: true,
      get: () => undefined,
    });
    try {
      await bootLoader();
      const style = document.getElementById('aw-critical-css')!;
      document.head.replaceChildren();
      replaceBody();
      await nextFrame(frames);
      expect(style.parentNode).toBe(document.head);
      window.AccessibilityWidget!.destroy();
    } finally {
      if (adopted) Object.defineProperty(Document.prototype, 'adoptedStyleSheets', adopted);
    }
  });

  it('leaves a destroyed widget out', async () => {
    const frames = stubFrames();
    await bootLoader();
    window.AccessibilityWidget!.destroy();
    replaceBody();
    await nextFrame(frames);
    expect(frames.count()).toBe(0);
    expect(document.querySelector('[data-aw-fab]')).toBeNull();
  });

  it('mount() puts back what the host removed at once', async () => {
    const fab = await bootLoader();
    const body = replaceBody();
    window.AccessibilityWidget!.mount();
    expect(body.lastChild).toBe(fab);
  });
});

describe('settings from another tab (PLAT-11)', () => {
  const html = document.documentElement;
  const KEY = 'accessibility-widget';

  /** Another tab stores `state` (null: removes it), then the browser tells this one. */
  function otherTab(state: WidgetState | null, key: string | null = KEY): void {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new StorageEvent('storage', { key }));
  }

  /** The storage writes made from here on, as `method:key`. */
  function recordWrites(): () => string[] {
    const spies = (['setItem', 'removeItem', 'clear'] as const).map((m) =>
      vi.spyOn(localStorage, m),
    );
    onTestFinished(() => spies.forEach((spy) => spy.mockRestore()));
    return () =>
      spies.flatMap((spy) =>
        spy.mock.calls.map((args) => `${spy.getMockName()}:${String(args[0])}`),
      );
  }

  it('applies them, tells the host, and writes nothing', async () => {
    await bootLoader(undefined, savedByCore({ grayscale: true }));
    const changes: WidgetState[] = [];
    const off = window.AccessibilityWidget!.on('stateChange', ({ state }) => changes.push(state));
    const next = savedByCore({ invertColors: true });
    localStorage.setItem(KEY, JSON.stringify(next));
    const writes = recordWrites();
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    off();
    expect(html.getAttribute('data-aw-invert')).toBe('1');
    expect(html.hasAttribute('data-aw-grayscale')).toBe(false);
    expect(changes).toHaveLength(1);
    expect(changes[0]!.features.invertColors).toBe(true);
    expect(writes()).toEqual([]);
  });

  it('checks them as on load and ignores other keys', async () => {
    await bootLoader();
    localStorage.setItem('other', '1');
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    otherTab({ features: { grayscale: 'yes', bogus: true }, fontSizeLevel: 9 } as never);
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
    expect(html.hasAttribute('data-aw-font-scale')).toBe(false);
  });

  it('turns everything off after a reset or clear() in the other tab', async () => {
    await bootLoader(undefined, savedByCore({ grayscale: true }));
    otherTab(null);
    expect(html.hasAttribute('data-aw-grayscale')).toBe(false);
    otherTab(savedByCore({ grayscale: true }));
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(html.hasAttribute('data-aw-grayscale')).toBe(false);
  });

  it('moves the FAB to the corner or position chosen there', async () => {
    const fab = await bootLoader();
    otherTab({ ...savedByCore(), fabCorner: 'top-left' });
    expect(fab.className).toBe('aw-fab aw-fab--top-left');
    otherTab({ ...savedByCore(), fabPosition: { x: 30, y: 40 } });
    expect(fab.getAttribute('data-aw-fab-pos')).toBe('custom');
    otherTab(savedByCore());
    expect(fab.className).toBe('aw-fab aw-fab--bottom-right');
    expect(fab.hasAttribute('data-aw-fab-pos')).toBe(false);
  });

  it('loads the core for a reading aid switched on there', async () => {
    await bootLoader();
    otherTab(savedByCore({ grayscale: true }));
    expect(coreScripts()).toHaveLength(0);
    otherTab(savedByCore({ readingMask: true }));
    expect(coreScripts()).toHaveLength(1);
  });

  it('updates the open panel through the core, in the language chosen there', async () => {
    const fab = await bootLoader({ locale: 'en' });
    fab.click();
    coreScripts()[0]!.dispatchEvent(new Event('load'));
    cssLink()!.dispatchEvent(new Event('load'));
    await flush();
    const panel = document.getElementById('aw-panel')!;
    const tile = panel.querySelector('[data-feature="grayscale"]')!;
    expect(tile.getAttribute('aria-checked')).toBe('false');
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...savedByCore({ grayscale: true }), locale: 'de' }),
    );
    const writes = recordWrites();
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    expect(tile.getAttribute('aria-checked')).toBe('true');
    expect(panel.getAttribute('lang')).toBe('de');
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
    expect(writes()).toEqual([]);
  });

  it('does nothing after destroy()', async () => {
    await bootLoader();
    window.AccessibilityWidget!.destroy();
    otherTab(savedByCore({ grayscale: true }));
    expect(html.hasAttribute('data-aw-grayscale')).toBe(false);
  });
});
