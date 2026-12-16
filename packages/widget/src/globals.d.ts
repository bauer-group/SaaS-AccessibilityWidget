import type { ProfileId, WidgetConfig, WidgetState, Locale } from './types/index.js';
import type { WidgetEventMap, WidgetEventName } from './util/events.js';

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
   * SRI digest (`sha384-…`) of each locale pack, `dist/i18n/<code>.json`,
   * built in the same run, baked into the core (ARCH-09). Empty in watch
   * builds.
   */
  const __AW_LOCALE_SRI__: Readonly<Record<string, string>>;

  interface Window {
    /** Public API — set by the loader. */
    AccessibilityWidget?: {
      open(opts?: {
        trigger?: HTMLElement;
        config?: WidgetConfig;
        locale?: Locale;
        statementUrl?: string;
      }): Promise<void>;
      close(): void;
      reset(): void;
      set(id: string, value: unknown): Promise<void>;
      applyProfile(id: string): Promise<boolean>;
      setLocale(locale: string): Promise<boolean>;
      setPosition(pos: { x: number; y: number } | null): void;
      getState(): WidgetState | null;
      on<K extends WidgetEventName>(
        name: K,
        handler: (detail: WidgetEventMap[K]) => void,
      ): () => void;
      version: string;
    };

    /**
     * Developer-supplied config: a plain object set by a script. Only its own
     * properties are read (see util/global-config.ts).
     */
    AccessibilityWidgetConfig?: WidgetConfig;

    /** Internal — set by the core bundle once loaded. */
    AccessibilityWidgetCore?: {
      open(opts: {
        trigger?: HTMLElement;
        config?: WidgetConfig;
        locale?: Locale | 'auto';
        statementUrl?: string;
      }): void;
      close(): void;
      set(id: string, value: unknown): void;
      applyProfile(id: string): boolean;
      setLocale(locale: string): boolean;
      reset(): void;
      getState(): WidgetState;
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

// Re-export public types so consumers importing from the package root
// also get the event map for `window.AccessibilityWidget.on<...>`.
export type { ProfileId, WidgetConfig, WidgetState, Locale, WidgetEventMap, WidgetEventName };
