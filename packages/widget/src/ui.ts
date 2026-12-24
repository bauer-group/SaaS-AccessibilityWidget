import { adoptCss } from './shared/adopt.js';
import { coreScript } from './util/core-script.js';

/** Tag of the widget's shadow host (PLAT-04), as the loader makes it. */
export const HOST_TAG = 'accessibility-widget-root';

let root: ShadowRoot | undefined;
/** Whether the core made the host itself: no loader handed one over. */
let own = false;
/** The root the widget CSS is adopted into. */
let styled: ShadowRoot | undefined;

/**
 * The widget's shadow root (PLAT-04), where FAB, panel and reading aids
 * live: the loader's, from the time `next` hands it over (core.mount());
 * without one and with `make`, a host of the core's own on <body>, for a
 * core run without the loader (tests, or a loader of an older release
 * still in the cache), without the FAB and its rules. The widget CSS,
 * bundled into the core, is adopted into it once, with the nonce of the
 * core's own tag, which the loader gave it; only while its host is in the
 * page (see renderFab() in loader.ts), so the loader hands it over again
 * once it has added the host.
 */
export function ui(next?: ShadowRoot, make?: boolean): ShadowRoot | undefined {
  if (next) {
    root = next;
    own = false;
  }
  if (!root && make) {
    root = document.createElement(HOST_TAG).attachShadow({ mode: 'open' });
    own = true;
  }
  if (root && own && !root.host.isConnected) document.body.appendChild(root.host);
  if (root && styled !== root && root.host.isConnected) {
    styled = root;
    adoptCss(root, __AW_CSS__, (coreScript && coreScript.nonce) || '');
  }
  return root;
}
