/**
 * readGlobalConfig() — the gate in front of window.AccessibilityWidgetConfig
 * (SEC-02). Markup can define a global through named access (DOM clobbering);
 * only an object a script made may act as the widget config. jsdom has no
 * named access on window, so these tests assign the clobbered values; the
 * markup-only attack runs in clobbering.browser.test.ts.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { WidgetConfig } from '../src/types/index.js';
import { readGlobalConfig } from '../src/util/global-config.js';

const setGlobal = (value: unknown): void => {
  window.AccessibilityWidgetConfig = value as WidgetConfig;
};

/** A live collection whose named item `corePath` stringifies to `href`. */
function clobberedCollection(href: string): HTMLCollectionOf<HTMLAnchorElement> {
  const box = document.createElement('div');
  box.innerHTML = `<a id="first"></a><a id="corePath" href="${href}"></a>`;
  return box.getElementsByTagName('a');
}

afterEach(() => {
  Reflect.deleteProperty(window, 'AccessibilityWidgetConfig');
});

describe('readGlobalConfig', () => {
  it('returns the own properties of the object a script assigned', () => {
    const cfg: WidgetConfig = { corePath: '/a11y/core.js', debug: true };
    setGlobal(cfg);
    const read = readGlobalConfig();
    expect(read).toEqual(cfg);
    expect(Object.getPrototypeOf(read)).toBeNull();
  });

  it('accepts an object without prototype', () => {
    const cfg = Object.assign(Object.create(null) as WidgetConfig, { position: 'top-left' });
    setGlobal(cfg);
    expect(readGlobalConfig()).toEqual({ position: 'top-left' });
  });

  it('never reads a value from a polluted Object.prototype', () => {
    const proto = Object.prototype as Record<string, unknown>;
    proto.corePath = 'https://evil.example/x.js';
    try {
      setGlobal({ position: 'top-left' });
      expect(readGlobalConfig().corePath).toBeUndefined();
      setGlobal(undefined);
      expect(readGlobalConfig().corePath).toBeUndefined();
    } finally {
      delete proto.corePath;
    }
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['a string', '{"corePath":"https://evil.example/x.js"}'],
    ['an array', [{ corePath: 'https://evil.example/x.js' }]],
  ])('returns {} for %s', (_name, value) => {
    setGlobal(value);
    expect(readGlobalConfig()).toEqual({});
  });

  it('returns {} for a clobbered HTMLCollection whose corePath is an <a href>', () => {
    const coll = clobberedCollection('https://evil.example/x.js');
    // The attack this gate stops: the named item stringifies to its href.
    expect(String((coll as unknown as WidgetConfig).corePath)).toBe('https://evil.example/x.js');
    setGlobal(coll);
    expect(readGlobalConfig()).toEqual({});
  });

  it('returns {} for a clobbered <form> whose corePath is an <input>', () => {
    const form = document.createElement('form');
    form.innerHTML = '<input name="corePath" value="https://evil.example/x.js">';
    setGlobal(form);
    expect(readGlobalConfig()).toEqual({});
  });

  it('returns {} for a single clobbered element and for a window', () => {
    setGlobal(document.createElement('a'));
    expect(readGlobalConfig()).toEqual({});
    setGlobal(window);
    expect(readGlobalConfig()).toEqual({});
  });
});
