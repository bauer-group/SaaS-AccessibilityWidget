/**
 * Public TypeScript surface for @bauer-group/accessibility-widget.
 *
 * Browser users load the IIFE bundles from /dist (loader + core).
 * Framework integrations (React, Vue, Angular, etc.) import the
 * type-level API from here. Importing it also types the page globals
 * `window.AccessibilityWidget` and `window.AccessibilityWidgetConfig` and
 * the `accessibility-widget:*` events on `document` (types/global.ts).
 */
export type * from './types/index.js';
export type * from './types/global.js';
export type { WidgetEventMap, WidgetEventName, WidgetEventSource } from './util/events.js';
