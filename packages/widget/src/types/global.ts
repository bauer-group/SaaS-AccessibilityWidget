/**
 * The page globals of the widget and the events it dispatches on `document`,
 * as published types (DOC-10). The package's type entry exports this module,
 * so importing any type from `@bauer-group/accessibility-widget` (or using
 * the `./esm` entry) types `window.AccessibilityWidget`,
 * `window.AccessibilityWidgetConfig` and
 * `document.addEventListener('accessibility-widget:<name>', …)`.
 *
 * Types only: the bundles gain nothing from this file.
 */
import type { Locale } from './locale.js';
import type { WidgetConfig, WidgetState } from './widget.js';
import type { WidgetEventMap, WidgetEventName } from '../util/events.js';

/** Options of `AccessibilityWidget.open()`. */
export interface WidgetOpenOptions {
  /**
   * Element focus returns to when the panel closes with focus inside it, and
   * the `trigger` of the `open` event. Default: the element focused at the call.
   */
  trigger?: HTMLElement;
  /** Config for this panel, over `window.AccessibilityWidgetConfig`. */
  config?: WidgetConfig;
  /** Panel language for this opening; `'auto'` keeps the stored or configured one. */
  locale?: Locale | 'auto';
  /** Statement link for this opening, checked like the `statementUrl` config field. */
  statementUrl?: string;
}

/**
 * `window.AccessibilityWidget`: the runtime API the loader sets when it
 * runs. Calls that need the core load it first, so they return promises.
 */
export interface AccessibilityWidgetApi {
  /** Open the panel; resolves once it is open. Mounts a destroyed widget first. */
  open(opts?: WidgetOpenOptions): Promise<void>;
  /** Close the panel; focus returns to its trigger only from inside the panel. */
  close(): void;
  /**
   * Reset every setting in place, as the panel's reset button does: the
   * stored settings are cleared and the page returns to what a first visit
   * shows (the host's `initialFeatures` included), read aloud stops, the
   * button returns to its configured corner. No reload; loads the core like
   * `set()`.
   */
  reset(): Promise<void>;
  /**
   * Turn a feature on or off (`set('fontSize', true)`), or set `contrastMode`,
   * `fontSizeLevel`, `lineHeightLevel`, `letterSpacingLevel`,
   * `saturationLevel` (0.5, 1 or 2), `oversized` or `ttsRate` (the
   * read-aloud speed: 0.75, 1, 1.25 or 1.5). Unknown ids are ignored. A
   * feature with levels comes on at the level last chosen, else at its
   * first step, as in `initialFeatures`.
   */
  set(id: string, value: unknown): Promise<void>;
  /**
   * Apply a profile preset; resolves `false` for an unknown profile. The
   * 1.x IDs (`visionImpaired`, `motor`, `cognitive`, `seizureSafe`,
   * `adhd`) still apply their preset as deprecated aliases.
   */
  applyProfile(id: string): Promise<boolean>;
  /** Switch the panel language; resolves `false` for an unsupported locale. */
  setLocale(locale: string): Promise<boolean>;
  /**
   * Move the button to viewport coordinates from the top left, or with
   * `null` back to its configured corner, forgetting a corner chosen in the
   * panel and where the panel was dragged. Loads the core like `set()`.
   */
  setPosition(pos: { x: number; y: number } | null): Promise<void>;
  /** The stored settings, validated; `null` when nothing is stored or configured. */
  getState(): WidgetState | null;
  /**
   * Mount the widget again after `destroy()`, with the settings stored by
   * then. Idempotent: while the widget is mounted it changes nothing.
   * `open()`, `set()`, `applyProfile()`, `setLocale()`, `setPosition()` and
   * `reset()` mount it too.
   */
  mount(): void;
  /**
   * Remove the widget from the page: the button, the panel, the reading
   * aids and speech, its styles and its attributes on `<html>`, and its
   * listeners. Stored settings and `on()` subscriptions stay; `mount()`
   * or running the loader script again brings it back.
   */
  destroy(): void;
  /**
   * Subscribe to a widget event; returns the function that unsubscribes.
   * Every event's `detail.source` says whether the visitor in the panel
   * (`'panel'`), your script through this API (`'api'`) or the loader
   * (`'loader'`: the button, another tab, a failed load) caused it.
   */
  on<K extends WidgetEventName>(name: K, handler: (detail: WidgetEventMap[K]) => void): () => void;
  /** Version of the loader, e.g. `'2.0.0'`. */
  readonly version: string;
}

/**
 * The widget's events as `document` dispatches them: a `CustomEvent` named
 * `accessibility-widget:<name>` whose `detail` is `WidgetEventMap[name]`.
 */
export type WidgetDocumentEventMap = {
  [K in WidgetEventName as `accessibility-widget:${K}`]: CustomEvent<WidgetEventMap[K]>;
};

declare global {
  interface Window {
    /** The runtime API, set by the loader. */
    AccessibilityWidget?: AccessibilityWidgetApi;
    /**
     * Config for the loader, set by a script before the loader runs: a plain
     * object, whose own properties alone are read.
     */
    AccessibilityWidgetConfig?: WidgetConfig;
  }

  // Declaration merging adds the widget's events to the DOM's own map.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface DocumentEventMap extends WidgetDocumentEventMap {}
}
