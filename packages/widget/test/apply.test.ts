import { describe, it, expect, beforeEach } from 'vitest';
import { applyState } from '../src/features/apply.js';
import { applyHostEffects } from '../src/shared/host-effects.js';
import { createDefaultState } from '../src/shared/state.js';
import type { WidgetState } from '../src/types/index.js';

const html = document.documentElement;

/** Every data-aw-* attribute currently on <html>, as name → value. */
function awAttrs(): Record<string, string> {
  return Object.fromEntries(
    Array.from(html.attributes)
      .filter((a) => a.name.startsWith('data-aw-'))
      .map((a) => [a.name, a.value]),
  );
}

function stateWith(patch: Partial<WidgetState>, on: (keyof WidgetState['features'])[] = []) {
  const s = { ...createDefaultState(), ...patch };
  for (const id of on) s.features[id] = true;
  return s;
}

describe('applyState', () => {
  beforeEach(() => {
    for (const name of Object.keys(awAttrs())) html.removeAttribute(name);
    html.removeAttribute('style');
  });

  // PLAT-02: with nothing active the host page must stay untouched.
  it('sets no attribute and no custom property when every feature is off', () => {
    applyState(createDefaultState());
    expect(awAttrs()).toEqual({});
    expect(html.hasAttribute('style')).toBe(false);
  });

  it('adds data-aw-contrast when contrast feature is on', () => {
    applyState(stateWith({ contrastMode: 'high' }, ['contrast']));
    expect(html.getAttribute('data-aw-contrast')).toBe('high');
  });

  it('removes data-aw-contrast when toggled off', () => {
    const s = stateWith({ contrastMode: 'dark' }, ['contrast']);
    applyState(s);
    expect(html.getAttribute('data-aw-contrast')).toBe('dark');
    s.features.contrast = false;
    applyState(s);
    expect(html.hasAttribute('data-aw-contrast')).toBe(false);
  });

  it('projects text size, line height and letter spacing only while their feature is on', () => {
    const s = stateWith({ fontSizeLevel: 1.4, lineHeightLevel: 1.8, letterSpacingLevel: 0.05 }, [
      'fontSize',
      'lineHeight',
      'letterSpacing',
    ]);
    applyState(s);
    expect(awAttrs()).toEqual({
      'data-aw-font-scale': '1.4',
      'data-aw-line-height': '1.8',
      'data-aw-letter-spacing': '0.05em',
    });
    expect(html.style.getPropertyValue('--aw-font-scale')).toBe('1.4');
    expect(html.style.getPropertyValue('--aw-line-height')).toBe('1.8');
    expect(html.style.getPropertyValue('--aw-letter-spacing')).toBe('0.05em');

    // A level without its feature flag has no effect (the panel shows "Off").
    s.features.fontSize = false;
    s.features.lineHeight = false;
    s.features.letterSpacing = false;
    applyState(s);
    expect(awAttrs()).toEqual({});
    expect(html.style.getPropertyValue('--aw-font-scale')).toBe('');
  });

  // FEAT-08: the WCAG 1.4.12 preset sets at least its four values.
  it('applies the textSpacing preset with the WCAG 1.4.12 minimums', () => {
    applyState(stateWith({}, ['textSpacing']));
    expect(awAttrs()).toEqual({
      'data-aw-line-height': '1.5',
      'data-aw-letter-spacing': '0.12em',
      'data-aw-text-spacing': '1',
    });
    // A larger individual level wins over the preset minimum.
    applyState(
      stateWith({ lineHeightLevel: 2, letterSpacingLevel: 0.05 }, [
        'textSpacing',
        'lineHeight',
        'letterSpacing',
      ]),
    );
    expect(html.getAttribute('data-aw-line-height')).toBe('2');
    expect(html.getAttribute('data-aw-letter-spacing')).toBe('0.12em');
  });

  // PLAT-03: one filter chain; "invert" marks a chain that inverts.
  it('marks the shared filter chain and whether it inverts', () => {
    const filterOf = (patch: Partial<WidgetState>, on: (keyof WidgetState['features'])[]) => {
      applyState(stateWith(patch, on));
      return html.getAttribute('data-aw-filter');
    };
    expect(filterOf({}, [])).toBeNull();
    expect(filterOf({ contrastMode: 'off' }, ['contrast'])).toBeNull();
    expect(filterOf({ contrastMode: 'high' }, ['contrast'])).toBe('1');
    expect(filterOf({}, ['grayscale'])).toBe('1');
    expect(filterOf({ contrastMode: 'dark' }, ['contrast', 'grayscale'])).toBe('invert');
    expect(filterOf({ contrastMode: 'invert' }, ['contrast'])).toBe('invert');
    expect(filterOf({ contrastMode: 'high' }, ['contrast', 'invertColors'])).toBe('invert');
    expect(html.getAttribute('data-aw-contrast')).toBe('high');
    expect(html.getAttribute('data-aw-invert')).toBe('1');
  });

  it('treats the base text size as inactive', () => {
    applyState(stateWith({ fontSizeLevel: 1 }, ['fontSize']));
    expect(html.hasAttribute('data-aw-font-scale')).toBe(false);
  });

  it('maps every boolean feature to its attribute', () => {
    applyState(
      stateWith({}, [
        'grayscale',
        'invertColors',
        'dyslexiaFont',
        'highlightLinks',
        'pauseAnimations',
        'bigCursor',
        'focusOutline',
      ]),
    );
    expect(awAttrs()).toEqual({
      'data-aw-grayscale': '1',
      'data-aw-invert': '1',
      'data-aw-filter': 'invert',
      'data-aw-dyslexia': '1',
      'data-aw-highlight-links': '1',
      'data-aw-pause-animations': '1',
      'data-aw-big-cursor': '1',
      'data-aw-focus': '1',
    });
  });
});

describe('applyHostEffects with untrusted persisted input', () => {
  beforeEach(() => {
    for (const name of Object.keys(awAttrs())) html.removeAttribute(name);
    html.removeAttribute('style');
  });

  it('ignores null, non-objects and missing features', () => {
    applyHostEffects(null);
    applyHostEffects(undefined);
    applyHostEffects(42 as never);
    applyHostEffects({ fontSizeLevel: 1.4 });
    expect(awAttrs()).toEqual({});
  });

  it('reads a pre-1.6 letter spacing of 0.1 as 0.12 em before the core migrates it', () => {
    applyHostEffects({ features: { letterSpacing: true }, letterSpacingLevel: 0.1 });
    expect(html.getAttribute('data-aw-letter-spacing')).toBe('0.12em');
  });

  it('drops out-of-range levels and unknown contrast modes', () => {
    applyHostEffects({
      features: { fontSize: true, lineHeight: true, letterSpacing: true, contrast: true },
      fontSizeLevel: 9999,
      lineHeightLevel: Number.NaN,
      letterSpacingLevel: '1em' as never,
      contrastMode: 'off',
    });
    expect(awAttrs()).toEqual({});
    applyHostEffects({ features: { contrast: true }, contrastMode: '"]{}' as never });
    expect(awAttrs()).toEqual({});
  });
});
