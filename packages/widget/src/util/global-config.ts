import type { WidgetConfig } from '../types/index.js';

/**
 * `window.AccessibilityWidgetConfig` if a script set it to an object, else `{}`.
 *
 * DOM clobbering (SEC-02): when the host sets no config, markup alone can
 * define the global. Two `<a id="AccessibilityWidgetConfig">` make it an
 * HTMLCollection whose `.corePath` is an `<a name="corePath" href="…">`, and
 * an element stringifies to its href. Injected HTML (a comment, a CMS
 * snippet) would so choose the script the loader adds, with the page's CSP
 * nonce. Elements, collections and same-origin windows carry their own tag
 * ("[object HTMLCollection]"), so only a script-made object passes. A
 * cross-origin frame named like the global does read "[object Object]", but
 * reading a property from it throws or yields a window, never a string.
 */
export function readGlobalConfig(): WidgetConfig {
  const c: unknown = typeof window === 'undefined' ? undefined : window.AccessibilityWidgetConfig;
  return Object.prototype.toString.call(c) === '[object Object]' ? (c as WidgetConfig) : {};
}
