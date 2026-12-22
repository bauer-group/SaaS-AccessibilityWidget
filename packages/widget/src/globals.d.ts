import type { WidgetState } from './types/index.js';
import type { WidgetOpenOptions } from './types/global.js';
import type { WidgetEventSource } from './util/events.js';

export {};

declare global {
  /**
   * The package version, injected at build time via esbuild `define`
   * (and by vitest's `define` in tests). Never a literal in source.
   */
  const __AW_VERSION__: string;
  /**
   * Official CDN origin (e.g. `https://widgets.professional-hosting.com`),
   * injected at build time. The loader rewrites a floating `v<major>/` base to
   * the immutable `<version>/` sibling only for this origin.
   */
  const __AW_CDN_ORIGIN__: string;
  /**
   * SRI digests (`sha384-…`) of the core bundle and the stylesheet built in
   * the same run, baked into the loader at build time. Empty in watch builds.
   */
  const __AW_CORE_SRI__: string;
  const __AW_CSS_SRI__: string;
  /**
   * SRI digest of the loader built in the same run, baked into the ESM entry
   * (esm.ts), which adds the loader tag. Empty in watch builds.
   */
  const __AW_LOADER_SRI__: string;
  /**
   * SRI digest (`sha384-…`) of each locale pack, `dist/i18n/<code>.json`,
   * built in the same run, baked into the core (ARCH-09). Empty in watch
   * builds.
   */
  const __AW_LOCALE_SRI__: Readonly<Record<string, string>>;

  // The public globals (AccessibilityWidget, AccessibilityWidgetConfig) are
  // declared in types/global.ts, which the package publishes; these are the
  // internal ones.
  interface Window {
    /**
     * Internal — set by the core bundle once loaded. Each method goes
     * through the core's dispatch() (ARCH-07); `source` (default 'api')
     * names the caller in the events.
     */
    AccessibilityWidgetCore?: {
      open(opts?: WidgetOpenOptions, source?: WidgetEventSource): void;
      close(source?: WidgetEventSource): void;
      set(id: string, value: unknown): void;
      applyProfile(id: string): boolean;
      setLocale(locale: string): boolean;
      setPosition(pos: { x: number; y: number } | null): void;
      reset(): void;
      getState(): WidgetState;
      /** Apply the stored settings again, without an event (the loader's mount()). */
      apply(): void;
      /** Apply settings another tab stored, without storing anything. */
      sync(): void;
      /** Put the panel and the reading aids back where the host removed them. */
      mount(): void;
      /** Close the panel and undo every effect on the page (the loader's destroy()). */
      destroy(): void;
      version: string;
    };

    /** Internal guard against double-loading. */
    __accessibilityWidgetLoaded?: boolean;

    /**
     * Internal: the version of the prepaint script that applied the stored
     * settings (prepaint.ts). The loader of that version skips that work.
     */
    __accessibilityWidgetPrepaint?: string;
  }
}
