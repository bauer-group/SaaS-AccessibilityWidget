/**
 * The widget's shadow root (PLAT-04) for the unit tests: FAB, panel and
 * reading aids live in it, as the loader (or, without the loader, the
 * core) made it.
 */
import { HOST_TAG } from '../src/ui.js';

/** The shadow root of the widget's host in <body>, if any. */
export const widgetUi = (): ShadowRoot | null =>
  document.querySelector(HOST_TAG)?.shadowRoot ?? null;

/** The FAB, in the widget's shadow root. */
export const fabOf = (): HTMLButtonElement | null =>
  widgetUi()?.querySelector<HTMLButtonElement>('[data-aw-fab]') ?? null;

/** The open panel, in the widget's shadow root. */
export const panelOf = (): HTMLElement | null => widgetUi()?.getElementById('aw-panel') ?? null;

/** The focused element, inside the widget's shadow root too. */
export function activeEl(): Element | null {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

/** A fresh shadow host of the widget in <body>, as the loader makes it. */
export function makeUi(): ShadowRoot {
  const root = document.createElement(HOST_TAG).attachShadow({ mode: 'open' });
  document.body.appendChild(root.host);
  return root;
}
