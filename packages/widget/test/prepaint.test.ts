/**
 * The optional prepaint script (src/prepaint.ts, ARCH-03): run synchronously
 * in <head>, it applies the stored settings before first paint with the
 * loader's checks (src/shared/), and the loader of its build does not
 * repeat that work. Its config comes only through readGlobalConfig()
 * (SEC-02), and markup cannot fake the flag the loader reads.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WidgetConfig, WidgetState } from '../src/types/index.js';
import { FAB_CSS, HOST_CSS } from '../src/styles/critical.js';
import { fabOf, widgetUi } from './ui.js';

const KEY = 'aw-prepaint-test';
const html = document.documentElement;

/** The widget's attributes on <html>. */
const dataAttrs = (): Record<string, string> =>
  Object.fromEntries(
    Array.from(html.attributes)
      .filter((a) => a.name.startsWith('data-aw-'))
      .map((a) => [a.name, a.value]),
  );

/** The text of each stylesheet adopted by the document, or by `root`. */
const sheets = (root: DocumentOrShadowRoot = document): string[] =>
  root.adoptedStyleSheets.map((s) => Array.from(s.cssRules, (r) => r.cssText).join(''));

/** Text of a stylesheet holding `css`, as the CSSOM serialises it. */
function serialised(css: string): string {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  return Array.from(sheet.cssRules, (r) => r.cssText).join('');
}

/**
 * A fresh page with `stored` (JSON text) under `opts.key`, and `opts.config`
 * (also `undefined`) as the config global; by default under KEY, configured.
 */
function reset(stored: string | null, opts: { config?: unknown; key?: string } = {}): void {
  // The previous test's loader, whose observer would react to this page.
  window.AccessibilityWidget?.destroy();
  document.body.replaceChildren();
  document.adoptedStyleSheets = [];
  for (const name of Object.keys(dataAttrs())) html.removeAttribute(name);
  html.removeAttribute('style');
  localStorage.clear();
  if (stored !== null) localStorage.setItem(opts.key ?? KEY, stored);
  window.AccessibilityWidgetConfig = (
    'config' in opts ? opts.config : { storageKey: KEY }
  ) as WidgetConfig;
  delete window.__accessibilityWidgetPrepaint;
  window.__accessibilityWidgetLoaded = false;
}

async function runPrepaint(): Promise<void> {
  vi.resetModules();
  await import('../src/prepaint.js');
}

async function runLoader(): Promise<void> {
  vi.resetModules();
  await import('../src/loader.js');
}

const saved = (state: Partial<WidgetState>): string =>
  JSON.stringify({ oversized: false, ...state });

afterEach(() => {
  delete window.__accessibilityWidgetPrepaint;
  Reflect.deleteProperty(window, 'AccessibilityWidgetConfig');
});

describe('prepaint script', () => {
  it('injects the host rules and applies the stored settings', async () => {
    reset(saved({ features: { grayscale: true, fontSize: true } as never, fontSizeLevel: 1.4 }));
    await runPrepaint();
    expect(sheets()).toEqual([serialised(HOST_CSS)]);
    expect(dataAttrs()).toEqual({
      'data-aw-font-scale': '1.4',
      'data-aw-grayscale': '1',
      'data-aw-filter': '1',
    });
    expect(html.style.getPropertyValue('--aw-font-scale')).toBe('1.4');
    expect(window.__accessibilityWidgetPrepaint).toBe(__AW_VERSION__);
  });

  // PLAT-02: the same projection as loader and core, so rem mode too.
  it('scales the root font size with textSizeMode rem', async () => {
    reset(saved({ features: { fontSize: true } as never, fontSizeLevel: 1.4 }), {
      config: { storageKey: KEY, textSizeMode: 'rem' },
    });
    html.style.fontSize = '10px';
    await runPrepaint();
    expect(dataAttrs()).toEqual({ 'data-aw-font-scale': '1.4', 'data-aw-font-mode': 'rem' });
    expect(html.style.getPropertyValue('--aw-root-fs')).toBe('10px');
  });

  it('applies initialFeatures when nothing is stored, and stores nothing', async () => {
    reset(null, { config: { storageKey: KEY, initialFeatures: { focusOutline: true } } });
    await runPrepaint();
    expect(dataAttrs()).toEqual({ 'data-aw-focus': '1' });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('applies only checked values', async () => {
    reset(
      JSON.stringify({
        features: { contrast: true, fontSize: true, letterSpacing: true },
        contrastMode: '"] html{display:none}',
        fontSizeLevel: 9,
        letterSpacingLevel: 0.1,
      }),
    );
    await runPrepaint();
    // An unknown mode and level are dropped; 0.1 em (1.5) means 0.12 em.
    expect(dataAttrs()).toEqual({ 'data-aw-letter-spacing': '0.12em' });
  });

  it('only sets its flag when nothing is stored or the JSON does not parse', async () => {
    for (const stored of [null, '{not json']) {
      reset(stored);
      await runPrepaint();
      expect(dataAttrs()).toEqual({});
      expect(sheets()).toHaveLength(1);
      expect(window.__accessibilityWidgetPrepaint).toBe(__AW_VERSION__);
    }
  });

  it('does nothing without constructable stylesheets, so the loader does it all', async () => {
    reset(saved({ features: { grayscale: true } as never }));
    // As in Chromium < 99, whose adoptedStyleSheets array is frozen.
    Object.defineProperty(document, 'adoptedStyleSheets', {
      configurable: true,
      get: () => Object.freeze([]),
    });
    try {
      await runPrepaint();
    } finally {
      Reflect.deleteProperty(document, 'adoptedStyleSheets');
    }
    expect(dataAttrs()).toEqual({});
    expect(window.__accessibilityWidgetPrepaint).toBeUndefined();
  });

  // SEC-02: the config only through readGlobalConfig().
  it('ignores a config that markup defines or a polluted Object.prototype supplies', async () => {
    const box = document.createElement('div');
    box.innerHTML = '<a id="x"></a><a id="storageKey" href="https://evil.example/"></a>';
    const proto = Object.prototype as Record<string, unknown>;
    proto.storageKey = 'polluted';
    proto.initialFeatures = { invertColors: true };
    const applied: Record<string, string>[] = [];
    try {
      for (const config of [box.getElementsByTagName('a'), undefined]) {
        reset(saved({ features: { grayscale: true } as never }), {
          config,
          key: 'accessibility-widget',
        });
        localStorage.setItem('polluted', saved({ features: { bigCursor: true } as never }));
        await runPrepaint();
        applied.push(dataAttrs());
      }
    } finally {
      delete proto.storageKey;
      delete proto.initialFeatures;
    }
    // The default key and no initialFeatures, as without a config. (Checked
    // after the clean-up: the polluted prototype confuses toEqual.)
    const grayscale = { 'data-aw-grayscale': '1', 'data-aw-filter': '1' };
    expect(applied).toEqual([grayscale, grayscale]);
  });
});

describe('loader after the prepaint script', () => {
  it('adds only the FAB rules and leaves the settings as the prepaint script applied them', async () => {
    reset(saved({ features: { grayscale: true } as never }));
    await runPrepaint();
    // Changed in between: a loader that applied the stored state again
    // would put the attribute back.
    html.removeAttribute('data-aw-grayscale');
    await runLoader();
    // The FAB rules in the widget's shadow root (PLAT-04).
    expect(sheets()).toEqual([serialised(HOST_CSS)]);
    expect(sheets(widgetUi()!)).toEqual([serialised(FAB_CSS)]);
    expect(html.hasAttribute('data-aw-grayscale')).toBe(false);
    expect(fabOf()).not.toBeNull();
    expect(window.AccessibilityWidget!.getState()?.features.grayscale).toBe(true);
  });

  // PLAT-11: the prepaint script's sheet stays after destroy(), inert without
  // the attributes; a later mount() applies the settings itself.
  it('applies the settings itself when mounted again after destroy()', async () => {
    reset(saved({ features: { grayscale: true } as never }));
    await runPrepaint();
    await runLoader();
    window.AccessibilityWidget!.destroy();
    expect(sheets()).toEqual([serialised(HOST_CSS)]);
    expect(dataAttrs()).toEqual({});
    window.AccessibilityWidget!.mount();
    expect(sheets()).toEqual([serialised(HOST_CSS)]);
    expect(sheets(widgetUi()!)).toEqual([serialised(FAB_CSS)]);
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
    window.AccessibilityWidget!.destroy();
  });

  it.each([
    ['another build', '0.9.0'],
    ['markup (DOM clobbering)', document.createElement('img')],
    ['a truthy non-string', true],
  ])('does it all when the flag comes from %s', async (_from, flag) => {
    reset(saved({ features: { grayscale: true } as never }));
    (window as unknown as Record<string, unknown>).__accessibilityWidgetPrepaint = flag;
    await runLoader();
    expect(sheets()).toEqual([serialised(HOST_CSS)]);
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
  });

  // SEC-02: a prototype-pollution bug elsewhere on the page can set a
  // string on Object.prototype, which window inherits. Taken for the flag,
  // the loader skipped the host rules, and no setting showed any effect.
  it('does it all when the flag is inherited from a polluted Object.prototype', async () => {
    reset(saved({ features: { grayscale: true } as never }));
    const proto = Object.prototype as Record<string, unknown>;
    proto.__accessibilityWidgetPrepaint = __AW_VERSION__;
    try {
      expect(window.__accessibilityWidgetPrepaint).toBe(__AW_VERSION__);
      await runLoader();
    } finally {
      delete proto.__accessibilityWidgetPrepaint;
    }
    expect(sheets()).toEqual([serialised(HOST_CSS)]);
    expect(html.getAttribute('data-aw-grayscale')).toBe('1');
  });
});
