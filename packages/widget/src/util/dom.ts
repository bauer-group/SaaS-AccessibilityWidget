export type AttrMap = Record<string, string | number | boolean | null | undefined>;
export type EventMap = Record<string, EventListener>;

export interface MakeOptions {
  class?: string;
  text?: string;
  attrs?: AttrMap;
  on?: EventMap;
  children?: (Node | null | undefined)[];
}

/**
 * Type-safe DOM builder. Intentionally does NOT accept raw HTML strings —
 * all content is set via textContent or pre-built child nodes. This keeps
 * the widget XSS-safe even if a future config field leaks untrusted input.
 */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  opts: MakeOptions = {},
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (opts.class) el.className = opts.class;
  if (opts.text !== undefined) el.textContent = opts.text;
  if (opts.attrs) {
    for (const [k, v] of Object.entries(opts.attrs)) {
      if (v === null || v === undefined || v === false) continue;
      el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  if (opts.on) {
    for (const [evt, handler] of Object.entries(opts.on)) {
      el.addEventListener(evt, handler);
    }
  }
  if (opts.children) {
    for (const child of opts.children) {
      if (child) el.appendChild(child);
    }
  }
  return el;
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Run `cb` when the browser is idle, at the latest after 2 s; after 1 s
 * where requestIdleCallback is missing.
 */
export function onceIdle(cb: () => void): void {
  const win = window as unknown as {
    requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(cb, { timeout: 2000 });
  else setTimeout(cb, 1000);
}
