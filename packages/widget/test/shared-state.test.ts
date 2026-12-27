/**
 * ARCH-11: the loader (when it runs) and the core (on load and on every
 * change) read a stored state with the same code, src/shared/. For each
 * stored payload — as saved today, as saved by 1.4.8, and malformed — the
 * loader must put the same attributes and custom properties on <html> as
 * the core, and its getState() must return the core's state. The prepaint
 * script (ARCH-03) must put the same ones there too.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { WidgetConfig, WidgetState } from '../src/types/index.js';
import { applyState } from '../src/features/apply.js';
import { createDefaultState } from '../src/shared/state.js';

import '../src/core.js';

const KEY = 'aw-parity';
const html = document.documentElement;

/** The widget's attributes and custom properties on <html>. */
function projection(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of Array.from(html.attributes)) {
    if (a.name.startsWith('data-aw-')) out[a.name] = a.value;
  }
  for (const name of Array.from(html.style)) {
    if (name.startsWith('--aw-')) out[name] = html.style.getPropertyValue(name);
  }
  return out;
}

/** A fresh page with `stored` (JSON text) under the configured key. */
function reset(stored: string, config: WidgetConfig): void {
  document.body.replaceChildren();
  document.adoptedStyleSheets = [];
  for (const name of Object.keys(projection())) {
    if (name.startsWith('data-aw-')) html.removeAttribute(name);
  }
  html.removeAttribute('style');
  localStorage.clear();
  localStorage.setItem(KEY, stored);
  window.AccessibilityWidgetConfig = { storageKey: KEY, ...config };
  // A loader after a prepaint script leaves the effects to it.
  delete window.__accessibilityWidgetPrepaint;
}

interface Reading {
  projection: Record<string, string>;
  state: WidgetState | null;
}

/** What a fresh loader applies before first paint, and its getState(). */
async function viaLoader(stored: string, config: WidgetConfig = {}): Promise<Reading> {
  reset(stored, config);
  window.__accessibilityWidgetLoaded = false;
  vi.resetModules();
  await import('../src/loader.js');
  return { projection: projection(), state: window.AccessibilityWidget!.getState() };
}

/** What a fresh prepaint script applies (prepaint.ts). */
async function viaPrepaint(
  stored: string,
  config: WidgetConfig = {},
): Promise<Reading['projection']> {
  reset(stored, config);
  vi.resetModules();
  await import('../src/prepaint.js');
  return projection();
}

/** What the core applies when it loads (core.ts: applyState(getState())). */
function viaCore(stored: string, config: WidgetConfig = {}): Reading {
  reset(stored, config);
  const state = window.AccessibilityWidgetCore!.getState();
  applyState(state);
  return { projection: projection(), state };
}

const json = (v: unknown): string => JSON.stringify(v);

/** Every feature id with `on` switched on, as the core stores it since 1.6. */
const savedFeatures = (on: string[]): Record<string, boolean> =>
  Object.fromEntries(Object.keys(createDefaultState().features).map((id) => [id, on.includes(id)]));

/** Stored payloads with something in them: both must read the same state. */
const STORED: [name: string, stored: string, config?: WidgetConfig][] = [
  [
    'saved today: top levels, a dark contrast and every field',
    json({
      features: savedFeatures([
        'fontSize',
        'lineHeight',
        'letterSpacing',
        'contrast',
        'dyslexiaFont',
        'highlightLinks',
        'bigCursor',
        'focusOutline',
        'hideImages',
        'saturation',
        'textAlign',
      ]),
      fontSizeLevel: 1.6,
      lineHeightLevel: 2,
      letterSpacingLevel: 0.12,
      saturationLevel: 0.5,
      contrastMode: 'dark',
      oversized: true,
      locale: 'fr',
      fabCorner: 'top-left',
      fabPosition: { x: 12, y: 34 },
      ttsRate: 1.25,
      profileUndo: { easierToSee: { fontSize: false, fontSizeLevel: 1, contrastMode: 'off' } },
    }),
  ],
  [
    'saved today: the text spacing preset over smaller levels',
    json({
      features: savedFeatures(['textSpacing', 'lineHeight', 'letterSpacing']),
      fontSizeLevel: 1,
      lineHeightLevel: 1.8,
      letterSpacingLevel: 0.05,
      contrastMode: 'off',
      oversized: false,
    }),
  ],
  [
    'saved today: invert colours with grayscale and a high contrast',
    json({
      features: savedFeatures(['invertColors', 'grayscale', 'contrast', 'pauseAnimations']),
      fontSizeLevel: 1.2,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'high',
      oversized: false,
    }),
  ],
  [
    'saved by 1.4.8: no textSpacing, letter spacing 0.1, read aloud and structure view on',
    json({
      features: {
        fontSize: true,
        lineHeight: false,
        letterSpacing: true,
        contrast: true,
        grayscale: false,
        invertColors: false,
        dyslexiaFont: false,
        highlightLinks: true,
        pauseAnimations: false,
        bigCursor: false,
        focusOutline: false,
        readingMask: true,
        readingGuide: false,
        tts: true,
        structureNav: true,
      },
      fontSizeLevel: 1.4,
      lineHeightLevel: 1.8,
      letterSpacingLevel: 0.1,
      contrastMode: 'high',
      oversized: false,
      fabPosition: { x: 10, y: 20 },
      locale: 'ja',
    }),
  ],
  [
    'the initialFeatures seed of a 1.4.8 loader, with an unknown id',
    json({
      features: { focusOutline: true, highlightLinks: true, notAFeature: true },
      fontSizeLevel: 1,
      lineHeightLevel: 1.5,
      letterSpacingLevel: 0,
      contrastMode: 'off',
    }),
  ],
  [
    'levels between and beyond their steps',
    json({
      features: { fontSize: true, lineHeight: true, letterSpacing: true },
      fontSizeLevel: 1.3,
      lineHeightLevel: 9,
      letterSpacingLevel: 0.3,
    }),
  ],
  [
    'values of the wrong type',
    json({
      features: { grayscale: 'yes', focusOutline: 0, contrast: 1, fontSize: true },
      fontSizeLevel: '1.4',
      contrastMode: ['high'],
      oversized: 'no',
      locale: 7,
      ttsRate: '1.25',
      fabPosition: { x: '1', y: 2 },
    }),
  ],
  [
    'an injected contrast mode, corner and locale',
    json({
      features: { contrast: true, invertColors: true },
      contrastMode: '"] html{display:none}',
      fabCorner: 'top-left" onclick="x',
      locale: 'de" onerror="x',
    }),
  ],
  [
    // FEAT-04: 2.0 renamed the presets and removed "blind".
    'saved by 1.x: undo records under the 1.x profile IDs and of blind',
    json({
      features: savedFeatures(['grayscale', 'pauseAnimations', 'highlightLinks']),
      oversized: false,
      profileUndo: {
        seizureSafe: { grayscale: false, pauseAnimations: false },
        blind: { highlightLinks: false },
      },
    }),
  ],
  ['features as an array', json({ features: ['grayscale'], fontSizeLevel: 1.2 })],
  ['features as a string', json({ features: 'grayscale', contrastMode: 'invert' })],
  [
    'Object.prototype keys and a "__proto__" key',
    '{"features":{"constructor":true,"toString":true,"__proto__":{"grayscale":true},' +
      '"focusOutline":true},"__proto__":{"fontSizeLevel":1.4},"locale":"constructor",' +
      '"profileUndo":{"constructor":{"grayscale":true},"motor":{"__proto__":true,"bigCursor":true}}}',
  ],
  ['JSON that is a number', '5'],
  ['JSON that is a string', '"grayscale"'],
  ['JSON that is an array', '[]'],
  [
    'only a FAB position, with initialFeatures that name an unknown id',
    json({ fabPosition: { x: 1, y: 2 } }),
    { initialFeatures: { grayscale: true, readingGuide: true, bogus: true } as never },
  ],
  [
    'JSON that does not parse, with initialFeatures',
    '{not json',
    { initialFeatures: { highlightLinks: true } },
  ],
  [
    'only a FAB position, with initialFeatures that have levels',
    json({ fabPosition: { x: 1, y: 2 } }),
    {
      initialFeatures: {
        fontSize: true,
        lineHeight: true,
        letterSpacing: true,
        contrast: true,
        saturation: true,
      },
    },
  ],
  [
    'features saved on at their default levels, which initialFeatures leave alone',
    json({
      features: savedFeatures(['fontSize', 'letterSpacing', 'contrast', 'saturation']),
      fontSizeLevel: 1,
      letterSpacingLevel: 0,
      saturationLevel: 1,
      contrastMode: 'off',
    }),
    { initialFeatures: { fontSize: true, contrast: true } },
  ],
];

beforeEach(() => {
  // No core warm-up in idle time: the test compares what each applies itself.
  vi.stubGlobal('requestIdleCallback', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.AccessibilityWidgetConfig = undefined;
});

describe('loader and core read a stored state alike (ARCH-11)', () => {
  it.each(STORED)('%s', async (_name, stored, config) => {
    const loader = await viaLoader(stored, config);
    const core = viaCore(stored, config);
    expect(loader.projection).toEqual(core.projection);
    expect(loader.state).toEqual(core.state);
    expect(await viaPrepaint(stored, config)).toEqual(core.projection);
  });

  // Nothing usable stored and no initialFeatures: the loader reports no
  // state (getState() is null) and applies nothing; the core reads defaults.
  it.each([
    ['JSON null', 'null'],
    ['JSON that does not parse', '{not json'],
    ['an empty string', ''],
  ])('%s', async (_name, stored) => {
    const loader = await viaLoader(stored);
    const core = viaCore(stored);
    expect(loader.projection).toEqual({});
    expect(core.projection).toEqual({});
    expect(await viaPrepaint(stored)).toEqual({});
    expect(loader.state).toBeNull();
    expect(core.state).toEqual(createDefaultState());
  });

  // The matrix is only meaningful if the cases do apply something.
  it('covers every attribute and custom property the widget sets', async () => {
    const seen = new Set<string>();
    for (const [, stored, config] of STORED) {
      for (const name of Object.keys((await viaLoader(stored, config)).projection)) seen.add(name);
    }
    expect([...seen].sort()).toEqual(
      [
        'data-aw-big-cursor',
        'data-aw-contrast',
        'data-aw-dyslexia',
        'data-aw-filter',
        'data-aw-focus',
        'data-aw-font-scale',
        'data-aw-grayscale',
        'data-aw-hide-images',
        'data-aw-highlight-links',
        'data-aw-invert',
        'data-aw-letter-spacing',
        'data-aw-line-height',
        'data-aw-pause-animations',
        'data-aw-saturation',
        'data-aw-text-align',
        'data-aw-text-spacing',
        '--aw-font-scale',
        '--aw-letter-spacing',
        '--aw-line-height',
      ].sort(),
    );
  });
});
