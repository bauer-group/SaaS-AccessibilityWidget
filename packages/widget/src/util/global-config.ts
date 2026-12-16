import type { WidgetConfig } from '../types/index.js';

/**
 * The own properties of `window.AccessibilityWidgetConfig`, if a script set
 * it to a plain object, on an object without prototype; else an empty one.
 *
 * DOM clobbering (SEC-02): when the host sets no config, markup alone can
 * define the global. Two `<a id="AccessibilityWidgetConfig">` make it an
 * HTMLCollection whose `.corePath` is an `<a name="corePath" href="…">`, and
 * an element stringifies to its href. Injected HTML (a comment, a CMS
 * snippet) would so choose the script the loader adds, with the page's CSP
 * nonce. Elements, collections and same-origin windows carry their own tag
 * ("[object HTMLCollection]"), so only a script-made object passes.
 *
 * Prototype pollution: copying the own properties onto a null prototype
 * means a polluted `Object.prototype.corePath` (from a bug elsewhere on the
 * page) is never read as config. The copy also defuses a cross-origin frame
 * named like the global, which reads "[object Object]": none of its
 * properties is enumerable, so nothing is copied and nothing throws.
 */
export function readGlobalConfig(): WidgetConfig {
  const c: unknown = typeof window === 'undefined' ? undefined : window.AccessibilityWidgetConfig;
  return Object.assign(
    Object.create(null) as WidgetConfig,
    Object.prototype.toString.call(c) === '[object Object]' ? c : null,
  );
}
