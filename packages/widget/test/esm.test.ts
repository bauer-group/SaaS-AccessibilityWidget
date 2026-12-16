/**
 * The ESM entry's init() (DOC-10): the config merged into the global, the
 * loader tag added once with the CDN URL and SRI of this build, the running
 * widget mounted instead, failures retried, and nothing done without a DOM
 * (server-side rendering). jsdom loads no scripts, so the tests fire the
 * tag's load and error events; the real loader from init() runs in
 * scripts/e2e-cdn.ts (esm-* scenarios).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccessibilityWidgetApi } from '../src/types/global.js';
import type { WidgetConfig } from '../src/types/index.js';

type Esm = typeof import('../src/esm.js');

/** A fresh module, so the loader request of an earlier test is forgotten. */
async function load(): Promise<Esm> {
  vi.resetModules();
  return import('../src/esm.js');
}

const tags = () => document.querySelectorAll<HTMLScriptElement>('script[data-aw-loader]');

/** What the loader does when it runs: set the API. */
function runLoader(): AccessibilityWidgetApi {
  const api = { mount: vi.fn(), version: '0.0.0-dev' } as unknown as AccessibilityWidgetApi;
  window.AccessibilityWidget = api;
  return api;
}

const CDN_LOADER =
  'https://widgets.professional-hosting.com/accessibility-widget/0.0.0-dev/accessibility-widget-loader.min.js';

beforeEach(() => {
  document.head.replaceChildren();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, 'AccessibilityWidget');
  Reflect.deleteProperty(window, 'AccessibilityWidgetConfig');
});

describe('init()', () => {
  it('adds the loader of its version from the CDN, pinned with its SRI digest', async () => {
    const { init } = await load();
    const done = init({ locale: 'fr' });
    const [tag, ...more] = tags();
    expect(more).toHaveLength(0);
    expect(tag?.src).toBe(CDN_LOADER);
    expect(tag?.integrity).toBe('sha384-test-loader');
    expect(tag?.crossOrigin).toBe('anonymous');
    expect(tag?.nonce).toBeFalsy();
    expect(window.AccessibilityWidgetConfig).toEqual({ locale: 'fr' });

    const api = runLoader();
    tag?.dispatchEvent(new Event('load'));
    await expect(done).resolves.toBe(api);
  });

  it('takes the URL, digest and nonce given, and pins nothing for its own URL', async () => {
    const { init } = await load();
    void init(undefined, { src: '/assets/aw/accessibility-widget-loader.min.js', nonce: 'n0nce' });
    const tag = tags()[0];
    expect(tag?.getAttribute('src')).toBe('/assets/aw/accessibility-widget-loader.min.js');
    expect(tag?.integrity).toBeFalsy();
    expect(tag?.crossOrigin).toBeFalsy();
    expect(tag?.nonce).toBe('n0nce');

    document.head.replaceChildren();
    const again = await load();
    void again.init({}, { src: '/aw/loader.js', integrity: 'sha384-own' });
    expect(tags()[0]?.integrity).toBe('sha384-own');
    expect(tags()[0]?.crossOrigin).toBe('anonymous');
  });

  it('keeps the keys of a config the page set and overrides those it gets', async () => {
    window.AccessibilityWidgetConfig = { position: 'top-left', locale: 'de' };
    const { init } = await load();
    void init({ locale: 'en', debug: true });
    const merged = window.AccessibilityWidgetConfig;
    expect(merged).toEqual({ position: 'top-left', locale: 'en', debug: true });
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
  });

  // SEC-02: the page's config is read only through readGlobalConfig().
  it('takes nothing from markup standing in for the config or a polluted prototype', async () => {
    const form = document.createElement('form');
    form.append(
      Object.assign(document.createElement('input'), {
        name: 'corePath',
        value: 'https://evil.example/x.js',
      }),
    );
    (window as unknown as Record<string, unknown>).AccessibilityWidgetConfig = form;
    const proto = Object.prototype as Record<string, unknown>;
    proto.cssPath = 'https://evil.example/x.css';
    try {
      const { init } = await load();
      void init({ locale: 'de' });
      const merged = window.AccessibilityWidgetConfig as Record<string, unknown>;
      expect(Object.keys(merged)).toEqual(['locale']);
      expect(Object.hasOwn(merged, 'cssPath')).toBe(false);
    } finally {
      delete proto.cssPath;
    }
  });

  it('adds the tag once while it loads', async () => {
    const { init } = await load();
    const first = init();
    const second = init({ locale: 'de' });
    expect(second).toBe(first);
    expect(tags()).toHaveLength(1);
    // The later config still reaches the global, which the loader reads when it runs.
    expect(window.AccessibilityWidgetConfig).toEqual({ locale: 'de' });
  });

  it('mounts the running widget instead of adding another loader', async () => {
    const api = runLoader();
    const { init } = await load();
    await expect(init({ locale: 'de' })).resolves.toBe(api);
    expect(api.mount).toHaveBeenCalledTimes(1);
    expect(tags()).toHaveLength(0);
    expect(window.AccessibilityWidgetConfig).toEqual({ locale: 'de' });
  });

  // SEC-02: markup can stand in for the API global but never makes a function.
  it('adds the loader when markup stands in for the API', async () => {
    const form = document.createElement('form');
    form.append(Object.assign(document.createElement('input'), { name: 'mount' }));
    (window as unknown as Record<string, unknown>).AccessibilityWidget = form;
    const { init } = await load();
    const done = init();
    expect(tags()).toHaveLength(1);
    tags()[0]?.dispatchEvent(new Event('load'));
    await expect(done).resolves.toBeUndefined();
  });

  it('rejects when the loader fails to load, and tries again on the next call', async () => {
    const { init } = await load();
    const failed = init();
    tags()[0]?.dispatchEvent(new Event('error'));
    await expect(failed).rejects.toThrow(`Failed to load ${CDN_LOADER}`);
    expect(tags()).toHaveLength(0);

    const retry = init();
    expect(retry).not.toBe(failed);
    expect(tags()).toHaveLength(1);
    const api = runLoader();
    tags()[0]?.dispatchEvent(new Event('load'));
    await expect(retry).resolves.toBe(api);
  });

  it('rejects when the page refuses the URL (Trusted Types), and tries again', async () => {
    const { init } = await load();
    const create = document.createElement.bind(document);
    const spy = vi.spyOn(document, 'createElement').mockImplementationOnce((name: string) => {
      const el = create(name);
      Object.defineProperty(el, 'src', {
        set() {
          throw new TypeError('This document requires TrustedScriptURL assignment.');
        },
      });
      return el;
    });
    await expect(init()).rejects.toThrow(TypeError);
    expect(tags()).toHaveLength(0);
    spy.mockRestore();
    void init();
    expect(tags()).toHaveLength(1);
  });

  it('does nothing without a DOM, and its import reads neither window nor document', async () => {
    vi.stubGlobal('window', undefined);
    vi.stubGlobal('document', undefined);
    const { init } = await load();
    await expect(init({ locale: 'de' } satisfies WidgetConfig)).resolves.toBeUndefined();
  });
});
