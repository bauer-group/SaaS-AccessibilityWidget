/*!
 * BAUER GROUP Accessibility Widget — ESM entry (init)
 * SPDX-License-Identifier: AGPL-3.0-only · © 2026 BAUER GROUP
 * AGPL-3.0-only or commercial (info@ge.bauer-group.com) — see LICENSE / LICENSING.md
 */
/*
 * (Regular comment, not part of the shipped `/*!` license banner.)
 * `import { init } from '@bauer-group/accessibility-widget/esm'` for apps
 * built with a bundler (DOC-10). init() does what docs/authoring-integrations.md
 * asks of an integration: it merges the config into
 * window.AccessibilityWidgetConfig and adds the loader <script> once. The
 * widget itself still runs from the loader's own URL, from which the loader
 * derives the core and the locale packs, as with the documented tag; this
 * module bundles none of it.
 *
 * Importing it reads neither window nor document, so server-side rendering
 * can import it; init() there does nothing.
 */
import type { WidgetConfig } from './types/index.js';
import type { AccessibilityWidgetApi } from './types/global.js';
import { readGlobalConfig } from './util/global-config.js';

export interface InitOptions {
  /**
   * URL of the loader script. Default: the loader of this package version on
   * the official CDN, from its immutable version directory, pinned with the
   * SRI digest of this build.
   */
  src?: string;
  /** SRI digest of the loader at `src` (`sha384-…`). Default: none for your own `src`. */
  integrity?: string;
  /**
   * CSP nonce for the loader tag; the loader passes it on to the core and to
   * the widget's `<style>` fallbacks.
   */
  nonce?: string;
}

/** The loader of this version on the official CDN (deploy/zones.json, basePrefix). */
const CDN_LOADER = `${__AW_CDN_ORIGIN__}/accessibility-widget/${__AW_VERSION__}/accessibility-widget-loader.min.js`;

/** The loader request in flight; cleared when it fails, so the next call retries. */
let loading: Promise<AccessibilityWidgetApi | undefined> | undefined;

/** The API the loader set: a function comes only from a script, never from markup. */
function running(): AccessibilityWidgetApi | undefined {
  const api = window.AccessibilityWidget;
  return typeof api?.mount == 'function' ? api : undefined;
}

/**
 * Start the widget from a bundled app. Merges `config` into
 * `window.AccessibilityWidgetConfig` (keys of a config the page already set
 * stay unless `config` sets them), then adds the loader `<script>` with the
 * `data-aw-loader` marker, unless the loader already runs: then it calls
 * `mount()`, which brings the widget back after `destroy()`. The loader reads
 * the config when it first runs, the panel each time it opens.
 *
 * Resolves with `window.AccessibilityWidget` once the loader has run, or
 * `undefined` on the server. Rejects when the loader fails to load (network,
 * SRI, CSP; on a page that enforces Trusted Types, the page's default policy
 * must accept the loader URL); a later call tries again.
 */
export function init(
  config?: WidgetConfig,
  options: InitOptions = {},
): Promise<AccessibilityWidgetApi | undefined> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(undefined);
  }
  // Read like the loader reads it (SEC-02): own properties of a script-set object.
  window.AccessibilityWidgetConfig = { ...readGlobalConfig(), ...config };
  const api = running();
  if (api) {
    api.mount();
    return Promise.resolve(api);
  }
  if (loading) return loading;
  const src = options.src ?? CDN_LOADER;
  const integrity = options.integrity ?? (options.src === undefined ? __AW_LOADER_SRI__ : '');
  loading = new Promise<AccessibilityWidgetApi | undefined>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; // throws on a page whose Trusted Types policies refuse it
    if (integrity) {
      s.integrity = integrity;
      s.crossOrigin = 'anonymous';
    }
    if (options.nonce) s.nonce = options.nonce;
    s.setAttribute('data-aw-loader', '1');
    s.onload = () => resolve(running());
    s.onerror = () => {
      s.remove();
      reject(new Error(`Failed to load ${src}`));
    };
    document.head.appendChild(s);
  }).catch((err: unknown) => {
    loading = undefined;
    throw err;
  });
  return loading;
}

export type { AccessibilityWidgetApi, WidgetConfig };
