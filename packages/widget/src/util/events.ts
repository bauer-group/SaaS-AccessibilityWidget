import type { Locale, ProfileId, WidgetState } from '../types/index.js';

/**
 * Who caused a change (ARCH-07): the visitor in the panel, the host's
 * script through the API, or the loader itself (the button and its
 * shortcut, a change in another tab, a failed load).
 */
export type WidgetEventSource = 'panel' | 'api' | 'loader';

/**
 * Public event map. Events are dispatched as `CustomEvent` on `document`
 * under the prefixed type name (`accessibility-widget:<name>`). Using
 * the DOM event system keeps loader and core decoupled — neither needs
 * to share a listener registry. A change fires the same events whether
 * the panel, the API or the loader caused it; `source` says which
 * (ARCH-07).
 */
export interface WidgetEventMap {
  stateChange: { state: WidgetState; source: WidgetEventSource };
  open: { trigger?: HTMLElement | null; source: WidgetEventSource };
  close: { source: WidgetEventSource };
  /** `profile` is the 2.0 ID, also when the preset was applied by its 1.x ID. */
  profileApplied: { profile: ProfileId; state: WidgetState; source: WidgetEventSource };
  localeChanged: { locale: Locale; source: WidgetEventSource };
  reset: { source: WidgetEventSource };
  /**
   * A widget asset failed to load (network error, 404, SRI mismatch, or the
   * core script ran without registering itself). The loader retries on the
   * next FAB click / API call. `trusted-types`: the page's `trusted-types`
   * CSP directive does not allow the policy name `accessibility-widget`;
   * the core URL is then assigned as a plain string (see docs/csp.md).
   * `locale-load`: a locale pack (`i18n/<code>.json`) failed to load or did
   * not match its SRI digest; the panel shows English for the rest of the
   * page's life. (No `css-load` since 2.0: the widget CSS is in the core.)
   */
  error: {
    phase: 'core-load' | 'trusted-types' | 'locale-load';
    url: string;
    source: 'loader';
  };
}

export type WidgetEventName = keyof WidgetEventMap;

const PREFIX = 'accessibility-widget:';

export function dispatchWidgetEvent<K extends WidgetEventName>(
  name: K,
  detail: WidgetEventMap[K],
): void {
  if (typeof document === 'undefined') return;
  try {
    document.dispatchEvent(new CustomEvent(PREFIX + name, { detail }));
  } catch {
    /* CustomEvent not supported on ancient browsers — widget drops this event */
  }
}

/**
 * Subscribe to a widget event. Returns an unsubscribe function; aborting
 * `signal` unsubscribes too.
 *
 * @example
 * ```ts
 * // React locally only — never forward widget state to analytics (Art. 9 GDPR,
 * // see docs/privacy.md).
 * const off = onWidgetEvent('open', () => document.body.classList.add('a11y-open'));
 * // later
 * off();
 * ```
 */
export function onWidgetEvent<K extends WidgetEventName>(
  name: K,
  handler: (detail: WidgetEventMap[K]) => void,
  signal?: AbortSignal,
): () => void {
  if (typeof document === 'undefined') return () => {};
  const listener = (e: Event): void => {
    handler((e as CustomEvent<WidgetEventMap[K]>).detail);
  };
  document.addEventListener(PREFIX + name, listener, { signal });
  return () => document.removeEventListener(PREFIX + name, listener);
}
