/**
 * Shared helpers for the real-browser project (vitest.config.ts → "browser").
 *
 * Every mount is a fresh host page in its own same-origin <iframe>: the built
 * loader (dist/, served unmodified at the server root) runs exactly as on a
 * customer site, so each test starts with a new window, no loaded core and
 * no leftover widget DOM. `host.input` drives the page with real Playwright
 * input (clicks, hover, keys); `host.win` / `host.doc` are for assertions,
 * `host.ui` is the widget's shadow root (PLAT-04), where FAB, panel and
 * reading aids live.
 */
import { expect, onTestFinished } from 'vitest';
import { commands, page, type FrameLocator, type Locator } from 'vitest/browser';
import type { AxeResults, ElementContext } from 'axe-core';
import axeSource from 'axe-core/axe.min.js?raw';
import type { WidgetConfig, WidgetState } from '../../src/types/index.js';

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/**
 * Viewport matrix for layout tests: 320 CSS px reflow width (WCAG 1.4.10),
 * a phone, a tablet, a short laptop and the common 1366×768 desktop.
 */
export const VIEWPORTS: readonly Viewport[] = [
  { width: 320, height: 256 },
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1280, height: 505 },
  { width: 1366, height: 768 },
];

export const DEFAULT_VIEWPORT: Viewport = { width: 1280, height: 800 };

/** WCAG 2.0–2.2 A/AA plus the EN 301 549 rule set (axe-core tag names). */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'EN-301-549'];

export type HostWindow = Window & typeof globalThis & { axe?: typeof import('axe-core') };

export interface MountOptions {
  /** Becomes `window.AccessibilityWidgetConfig` before the loader runs. */
  config?: WidgetConfig;
  /**
   * Persisted widget state, written before the loader runs (returning
   * visitor). Gets `oversized: false` unless given, like every state the core
   * stores: the loader warms the core only for such a state (V1-03).
   */
  state?: Partial<WidgetState>;
  /** Extra markup for <head> (e.g. a host stylesheet). */
  head?: string;
  /** Host page content placed before the loader tag. */
  body?: string;
  /**
   * Load the prepaint script (ARCH-03) synchronously in <head>, after the
   * config, as docs/usage.md shows.
   */
  prepaint?: boolean;
  /** A synchronous loader tag at the end of <head> instead of the documented deferred one. */
  loaderInHead?: boolean;
  /** <html lang>. */
  lang?: string;
  /** <html dir>. */
  dir?: 'ltr' | 'rtl';
  viewport?: Viewport;
}

/** What <html> carried at the end of <head>, before the body was parsed. */
export interface HeadProbe {
  /** Whether <body> existed (false: recorded before first paint). */
  body: boolean;
  /** The widget's attributes on <html>, as `name=value`. */
  attrs: string[];
  /** Computed `filter` of <html>. */
  filter: string;
  /** Every attribute of <html>, as `name=value`. */
  root: string[];
  /** The markup of <head>, which is complete by then. */
  head: string;
}

export interface Host {
  frame: HTMLIFrameElement;
  /** Recorded by an inline script at the end of <head> (ARCH-03). */
  headProbe: HeadProbe;
  win: HostWindow;
  doc: Document;
  /** The widget's shadow root (PLAT-04): FAB, panel and reading aids. */
  ui: ShadowRoot;
  /** Real user input inside the host page (Playwright frame locator). */
  input: FrameLocator;
  /** localStorage key of this mount (unique, so mounts never share state). */
  storageKey: string;
  fab: HTMLButtonElement;
  panel(): HTMLElement | null;
  /**
   * The focused element, also inside the widget's shadow root, where the
   * document reports only the shadow host.
   */
  active(): Element | null;
  /** Text currently in the panel's status live region. */
  liveText(): string;
  /** Locator for any element of the host page, for real clicks / hover. */
  locate(el: Element): Locator;
  /**
   * Click the FAB and wait until the panel is open, widget.css applies and
   * the panel's language pack, if it needs one, has loaded (ARCH-09).
   */
  openPanel(): Promise<HTMLElement>;
  setViewport(vp: Viewport): Promise<void>;
}

const LOADER_FILE = 'accessibility-widget-loader.min.js';
const PREPAINT_FILE = 'accessibility-widget-prepaint.min.js';
/** Tag of the widget's shadow host (PLAT-04). */
export const HOST_TAG = 'accessibility-widget-root';

/** The focused element of `doc`, inside open shadow roots too. */
export function deepActive(doc: Document): Element | null {
  let el = doc.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

/** Records host.headProbe; the last element of every mount's <head>. */
const HEAD_PROBE =
  '<script>(function(h){function f(a){return a.name+"="+a.value}' +
  'window.__awHeadProbe={body:!!document.body,' +
  "attrs:[].filter.call(h.attributes,function(a){return a.name.indexOf('data-aw-')===0})" +
  '.map(f),filter:getComputedStyle(h).filter,root:[].map.call(h.attributes,f),' +
  'head:document.head.innerHTML}})(document.documentElement)</script>';

let seq = 0;
/**
 * Test files run in parallel on one origin and so share one localStorage;
 * a per-file prefix keeps their storage keys (and the panel's `-pos` key)
 * apart. A counter alone restarts at 1 in every file, so one file's seeded
 * state leaked into another file's mount.
 */
const FILE_ID = Math.random().toString(36).slice(2, 8);

export function nextFrame(win: Window): Promise<void> {
  return new Promise((resolve) => win.requestAnimationFrame(() => resolve()));
}

function sizeFrame(frame: HTMLIFrameElement, vp: Viewport): void {
  frame.style.cssText = `position:fixed;top:0;left:0;border:0;width:${vp.width}px;height:${vp.height}px`;
}

/** Mount a host page with the documented loader tag; removed after the test. */
export async function mountWidget(opts: MountOptions = {}): Promise<Host> {
  seq += 1;
  const storageKey = opts.config?.storageKey ?? `aw-browser-test-${FILE_ID}-${seq}`;
  const config: WidgetConfig = { ...opts.config, storageKey };
  if (opts.state) {
    localStorage.setItem(storageKey, JSON.stringify({ oversized: false, ...opts.state }));
  }

  const frame = document.createElement('iframe');
  frame.title = 'Host page';
  sizeFrame(frame, opts.viewport ?? DEFAULT_VIEWPORT);
  const script = (file: string, attrs = ''): string =>
    `<script src="${new URL(`/${file}`, location.origin).href}"${attrs}></script>`;
  frame.srcdoc =
    `<!doctype html><html lang="${opts.lang ?? 'en'}" dir="${opts.dir ?? 'ltr'}">` +
    '<head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    `<title>Host page</title>${opts.head ?? ''}` +
    `<script>window.AccessibilityWidgetConfig=${JSON.stringify(config)}</script>` +
    (opts.prepaint ? script(PREPAINT_FILE) : '') +
    (opts.loaderInHead ? script(LOADER_FILE) : '') +
    `${HEAD_PROBE}</head>` +
    `<body>${opts.body ?? '<main><h1>Host page</h1><p>Host content.</p></main>'}` +
    `${opts.loaderInHead ? '' : script(LOADER_FILE, ' defer')}</body></html>`;
  const loaded = new Promise<void>((resolve) =>
    frame.addEventListener('load', () => resolve(), { once: true }),
  );
  document.body.appendChild(frame);
  onTestFinished(() => {
    frame.remove();
    localStorage.removeItem(storageKey);
  });
  await loaded;

  const win = frame.contentWindow as HostWindow;
  const doc = frame.contentDocument!;
  // The loader's host is the last of the page: markup can add look-alikes.
  const ui = Array.from(doc.querySelectorAll(HOST_TAG)).pop()?.shadowRoot;
  const fab = ui?.querySelector<HTMLButtonElement>('[data-aw-fab]');
  if (!ui || !fab) throw new Error(`loader rendered no FAB — is dist/${LOADER_FILE} built?`);
  const input = page.frameLocator(page.elementLocator(frame));

  const host: Host = {
    frame,
    headProbe: (win as unknown as { __awHeadProbe: HeadProbe }).__awHeadProbe,
    win,
    doc,
    ui,
    input,
    storageKey,
    fab,
    panel: () => ui.getElementById('aw-panel'),
    active: () => deepActive(doc),
    liveText: () => ui.querySelector('.aw-live')?.textContent ?? '',
    locate(el) {
      let id = el.getAttribute('data-testid');
      if (!id) {
        seq += 1;
        id = `aw-target-${seq}`;
        el.setAttribute('data-testid', id);
      }
      return input.getByTestId(id);
    },
    async openPanel() {
      await host.locate(fab).click();
      await expect.poll(() => host.panel(), { timeout: 10_000 }).not.toBeNull();
      const panel = host.panel()!;
      // The loader opens the panel once widget.css has loaded, or after 3 s
      // without it; wait until it applies (not `position: fixed`, which the
      // browser's own popover style sets too).
      await expect
        .poll(() => win.getComputedStyle(panel).boxSizing, { timeout: 10_000 })
        .toBe('border-box');
      await expect
        .poll(() => panel.querySelector('[aria-busy="true"]'), { timeout: 10_000 })
        .toBeNull();
      return panel;
    },
    async setViewport(vp) {
      sizeFrame(frame, vp);
      await nextFrame(win);
    },
  };
  return host;
}

/**
 * Run axe-core inside the host page on `context` (an element, or axe's
 * `{ include: [...] }`), restricted to AXE_TAGS, or to the axe `rules`
 * given. axe is injected into the host window because it audits its own
 * document. It audits settled styles: running transitions finish first, else
 * a control that widget.css has just styled is measured in a colour halfway
 * from the browser default.
 */
export async function runAxe(
  host: Host,
  context: ElementContext,
  rules?: string[],
): Promise<AxeResults> {
  await Promise.all(host.doc.getAnimations().map((a) => a.finished.catch(() => undefined)));
  if (!host.win.axe) {
    const script = host.doc.createElement('script');
    script.textContent = axeSource;
    host.doc.head.appendChild(script);
  }
  return host.win.axe!.run(context, {
    runOnly: rules ? { type: 'rule', values: rules } : { type: 'tag', values: AXE_TAGS },
    resultTypes: ['violations'],
  });
}

/** Whether `rect` lies completely inside the host viewport. */
export function insideViewport(host: Host, rect: DOMRect): boolean {
  const { clientWidth, clientHeight } = host.doc.documentElement;
  return (
    rect.left >= 0 && rect.top >= 0 && rect.right <= clientWidth && rect.bottom <= clientHeight
  );
}

/** Emulate media features (dark mode, forced colours, print, reduced motion) for this test only. */
export async function emulateMedia(
  options: Parameters<typeof commands.emulateMedia>[0],
): Promise<void> {
  await commands.emulateMedia(options);
  onTestFinished(() =>
    commands.emulateMedia({
      colorScheme: null,
      forcedColors: null,
      media: null,
      reducedMotion: null,
    }),
  );
}

/** sRGB channels of a computed `rgb()` / `rgba()` colour. */
export function rgb(color: string): [number, number, number] {
  const m = /rgba?\((\d+), (\d+), (\d+)/.exec(color);
  if (!m) throw new Error(`not an rgb() colour: ${color}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** WCAG 2.x contrast ratio of two computed colours. */
export function contrast(a: string, b: string): number {
  const lum = (c: string): number => {
    const [r, g, bl] = rgb(c).map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export interface Utterance {
  text: string;
  lang: string;
  rate: number;
  voice: { name: string } | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export interface Speech {
  spoken: Utterance[];
  cancels: number;
  /** End the current utterance as an engine does after speaking it. */
  finish(): void;
}

/**
 * Replace the host page's Web Speech API (both globals: Playwright's WebKit
 * on Windows has no SpeechSynthesisUtterance) before reading starts.
 * Records every utterance; the test ends them, as an engine would.
 */
export function stubSpeech(host: Host, voices: object[] = []): Speech {
  const speech: Speech = {
    spoken: [],
    cancels: 0,
    finish: () => speech.spoken[speech.spoken.length - 1]!.onend?.(),
  };
  Object.defineProperty(host.win, 'speechSynthesis', {
    configurable: true,
    value: {
      speak: (u: Utterance) => speech.spoken.push(u),
      cancel: () => (speech.cancels += 1),
      getVoices: () => voices,
    },
  });
  Object.defineProperty(host.win, 'SpeechSynthesisUtterance', {
    configurable: true,
    writable: true,
    value: class {
      lang = '';
      rate = 1;
      voice = null;
      onend = null;
      onerror = null;
      constructor(public text: string) {}
    },
  });
  return speech;
}
