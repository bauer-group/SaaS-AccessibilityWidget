import type { Locale } from './locale.js';

export const FEATURE_IDS = [
  'fontSize',
  'lineHeight',
  'letterSpacing',
  'textSpacing',
  'textAlign',
  'contrast',
  'grayscale',
  'saturation',
  'invertColors',
  'dyslexiaFont',
  'highlightLinks',
  'pauseAnimations',
  'hideImages',
  'bigCursor',
  'focusOutline',
  'readingMask',
  'readingGuide',
  'tts',
  'structureNav',
] as const;

export type FeatureId = (typeof FEATURE_IDS)[number];

export const CONTRAST_MODES = ['off', 'high', 'dark', 'invert'] as const;
export type ContrastMode = (typeof CONTRAST_MODES)[number];

/**
 * Profile presets, named since 2.0 for what they do, not for a disability
 * or condition (FEAT-04). 2.0 removed `blind` (deprecated since 1.6): it
 * only switched visual aids, which a screen reader user does not need.
 */
export const PROFILE_IDS = [
  'easierToSee',
  'easierToOperate',
  'easierToRead',
  'reduceMotion',
  'fewerDistractions',
] as const;
export type ProfileId = (typeof PROFILE_IDS)[number];

/**
 * The 1.x IDs of the presets, in `PROFILE_IDS` order: deprecated aliases
 * since 2.0 (FEAT-04). `applyProfile()` accepts them (with `debug`, it
 * warns once per page), and a stored undo record under one moves to the
 * new ID. A later major removes them.
 */
export const LEGACY_PROFILE_IDS = [
  'visionImpaired',
  'motor',
  'cognitive',
  'seizureSafe',
  'adhd',
] as const;

export const POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left'] as const;
export type Position = (typeof POSITIONS)[number];

/** How the `fontSize` feature scales the page: see `WidgetConfig.textSizeMode`. */
export type TextSizeMode = 'zoom' | 'rem';

export interface WidgetState {
  features: Record<FeatureId, boolean>;
  fontSizeLevel: number;
  lineHeightLevel: number;
  letterSpacingLevel: number;
  /**
   * Colour saturation while `saturation` is on (FEAT-14): 0.5 (lower) or 2
   * (higher); 1, the default, changes nothing.
   */
  saturationLevel: number;
  contrastMode: ContrastMode;
  /** Enlarges panel controls & tap targets — independent from font-size feature. */
  oversized?: boolean;
  /**
   * Custom FAB position set by user drag (only populated when `draggableFab`
   * is enabled and the user actually moved the button). Coordinates are
   * viewport-pixel distances from the **top-left** corner. When absent, the
   * FAB uses the configured `position` + `offset` anchor.
   */
  fabPosition?: { x: number; y: number } | null;
  /**
   * FAB corner chosen in the panel's position control (A11Y-11), in place
   * of the configured `position`. A dragged `fabPosition` still wins.
   * Absent: the configured corner.
   */
  fabCorner?: Position;
  /**
   * User-chosen locale override. When set, wins over `config.locale`
   * on the next panel open and gets applied on reload by the loader.
   * Populated by the in-panel language dropdown and the public
   * `setLocale()` runtime API.
   */
  locale?: string;
  /** Read-aloud speed chosen in the panel (PLAT-09): 0.75, 1, 1.25 or 1.5. Absent: 1. */
  ttsRate?: number;
  /**
   * Per active profile, the settings its activation changed with their
   * previous values, so pressing the profile again restores exactly those
   * (FEAT-04). Written by profile activation, removed when it is taken back.
   */
  profileUndo?: Partial<Record<ProfileId, ProfileSnapshot>>;
}

/** Settings a profile replaced, with their values before it (see `profileUndo`). */
export type ProfileSnapshot = Partial<Record<FeatureId, boolean>> &
  Partial<
    Pick<
      WidgetState,
      'fontSizeLevel' | 'lineHeightLevel' | 'letterSpacingLevel' | 'saturationLevel'
    >
  > & {
    contrastMode?: ContrastMode;
  };

/**
 * Host-supplied configuration for the widget loader.
 *
 * Set via `window.AccessibilityWidgetConfig = { … }` **before** the loader
 * script executes. All fields are optional — the widget ships with sensible
 * defaults. Invalid values are coerced to defaults; with `debug: true` they
 * emit console warnings so mis-configurations are discoverable.
 *
 * @example Minimal override
 * ```ts
 * window.AccessibilityWidgetConfig = { locale: 'de', primaryColor: '#0058a3' };
 * ```
 *
 * @example Enterprise deployment
 * ```ts
 * window.AccessibilityWidgetConfig = {
 *   corePath: '/assets/accessibility-widget-core.min.js',
 *   coreIntegrity: 'sha384-…',
 *   position: 'bottom-left',
 *   offset: { x: 24, y: 96 },  // clear the chat widget
 *   zIndex: 9999,
 *   primaryColor: '#0058a3',
 *   storageKey: 'mycorp-a11y',
 *   statementUrl: '/accessibility-statement',
 *   disabledFeatures: ['tts'],
 *   initialFeatures: { focusOutline: true },
 *   debug: false,
 * };
 * ```
 */
export interface WidgetConfig {
  // ─── asset loading ────────────────────────────────────────────────
  /**
   * URL to the on-demand core bundle. Default: `accessibility-widget-core.min.js`
   * next to the loader script (on the CDN: the loader's immutable version
   * directory). Falls back to `/accessibility-widget/accessibility-widget-core.min.js`
   * when the loader is bundled / inlined and cannot see its own URL.
   */
  corePath?: string;
  /**
   * Ignored since 2.0: the widget CSS is part of the core bundle, which
   * adopts it into the widget's shadow root, so no stylesheet loads. With
   * `debug: true` the core warns when it is set.
   * @deprecated Remove it; a later major release drops the key.
   */
  cssPath?: string;
  /**
   * SRI hash for the core bundle (`sha384-…`). Matches the value printed in `dist/integrity.txt`.
   * Default: the build's own hash when `corePath` is not set and the loader runs from the
   * official CDN (immutable version directory), else none.
   */
  coreIntegrity?: string | null;
  /**
   * Ignored since 2.0, like `cssPath`: `coreIntegrity` covers the widget
   * CSS, which is part of the core bundle.
   * @deprecated Remove it; a later major release drops the key.
   */
  cssIntegrity?: string | null;

  // ─── localization ─────────────────────────────────────────────────
  /**
   * Widget locale. `'auto'` (default) picks from `document.documentElement.lang`
   * or `navigator.language`, falling back to `fallbackLocale`. Set explicitly to override.
   */
  locale?: Locale | 'auto';
  /**
   * Widget locale when neither `locale`, the visitor's choice,
   * `document.documentElement.lang` nor `navigator.language` is a supported
   * locale. Default: `en` (1.x: `de`). An unsupported value is ignored and
   * `en` applies (with `debug: true`, a warning).
   */
  fallbackLocale?: Locale;

  // ─── UI / branding ────────────────────────────────────────────────
  /**
   * FAB anchor corner; the panel opens next to it, on RTL pages too.
   * Default: `bottom-right`.
   */
  position?: Position;
  /**
   * Pixel offset of the FAB, and of the panel beside it, from the anchor
   * corner, on top of the safe-area inset of notched screens.
   * Useful when other fixed elements (chat widgets, cookie banners) would collide.
   * Default: `{ x: 20, y: 20 }`.
   */
  offset?: { x?: number; y?: number };
  /**
   * Override the FAB z-index. Default: `2147483646` (one below max int32).
   * Lower values allow in-page dialogs to stack on top of the FAB.
   */
  zIndex?: number;
  /**
   * FAB background color. Default: `#0058a3` (BAUER GROUP blue). A plain
   * CSS colour; anything else, also a substitution function (`var()`,
   * `env()`, `attr()`, `if()`) or an escape, is ignored and the default
   * applies (with `debug: true`, a warning).
   */
  primaryColor?: string;
  /** Override the FAB `aria-label`. `null` → use the localized default for the active locale. */
  buttonLabel?: string | null;

  // ─── persistence ──────────────────────────────────────────────────
  /**
   * localStorage key for user preferences. Default: `accessibility-widget`.
   * Change this to namespace the widget on multi-tenant platforms where
   * different sub-brands need isolated preferences.
   */
  storageKey?: string;

  // ─── initial experience ───────────────────────────────────────────
  /**
   * Features turned ON for a visitor who has no stored settings yet. They
   * apply without being stored: nothing is written to localStorage until a
   * setting changes (in the panel or by the API), which stores them along
   * with that change — from then on the stored state wins. The loader
   * applies the CSS features itself; reading mask, reading guide and pause
   * animations also load the core in idle time.
   *
   * A feature with levels starts at its first step: `fontSize` 1.2,
   * `lineHeight` 1.8, `letterSpacing` 0.05 em, `contrast` 'high',
   * `saturation` 0.5 (less colour).
   *
   * @example Public-sector site that wants a visible focus ring by default
   * ```ts
   * { initialFeatures: { focusOutline: true, highlightLinks: true } }
   * ```
   */
  initialFeatures?: Partial<Record<FeatureId, boolean>>;

  // ─── feature gating ───────────────────────────────────────────────
  /**
   * Features hidden from the panel UI. Useful when certain features don't
   * make sense in context (e.g. `tts` on a site with no text content).
   * Hidden features are neither toggle-able nor activated by profile presets.
   */
  disabledFeatures?: readonly FeatureId[];

  // ─── legal / compliance ───────────────────────────────────────────
  /**
   * URL of the site's accessibility statement. When set, a link is rendered
   * in the panel footer (label is localized — see `Translation.statementLink`).
   * Recommended, e.g. to link the service information required by
   * § 14 BFSG i. V. m. Anlage 3 BFSG.
   *
   * Absolute URLs (`http://`, `https://`) open in a new tab with
   * `rel="noopener noreferrer"`; relative paths stay same-tab.
   * Only absolute `http(s)` / `mailto:` URLs and relative paths, queries or
   * fragments are accepted — any other scheme (`javascript:`, `data:`, …)
   * and scheme-relative `//host/…` are dropped and no link is rendered.
   */
  statementUrl?: string;

  /**
   * URL where visitors report a barrier: a form or a `mailto:` address.
   * Rendered as a link in the panel footer (label: `Translation.feedbackLink`)
   * and checked like `statementUrl`. Not set: no link.
   *
   * @example
   * ```ts
   * { feedbackUrl: 'mailto:barrierefreiheit@example.com' }
   * ```
   */
  feedbackUrl?: string;

  /**
   * URL of the site's information in easy-to-read language (German:
   * "Leichte Sprache"). Rendered as a link in the panel footer (label:
   * `Translation.easyLanguageLink`) and checked like `statementUrl`. The
   * widget does not simplify any text itself. Not set: no link.
   */
  easyLanguageUrl?: string;

  /**
   * URL of the site's information in sign language, e.g. a page with videos.
   * Rendered as a link in the panel footer (label:
   * `Translation.signLanguageLink`) and checked like `statementUrl`. The
   * widget does not translate anything itself. Not set: no link.
   */
  signLanguageUrl?: string;

  /**
   * Optional free-form disclaimer text rendered in the panel footer above
   * the "Powered by" line. No default — if you want the footer to carry
   * guidance ("Feedback zur Barrierefreiheit bitte an die Hotline …"), set
   * it per host. Kept as plain text, not HTML; line breaks render as
   * whitespace.
   *
   * @example
   * ```ts
   * { disclaimer: 'Feedback an barrierefreiheit@example.com' }
   * ```
   */
  disclaimer?: string;

  /**
   * Suppress the "Powered by BAUER GROUP Accessibility-Widget" footer line.
   * Intended for white-label deployments — the default (`false`) shows a
   * small localised attribution with a link back to the product page.
   */
  hidePoweredBy?: boolean;

  // ─── behavior ─────────────────────────────────────────────────────
  /**
   * When true, end users can drag the FAB to a custom position (pointer or
   * keyboard). The chosen position persists under `storageKey` as part of
   * the widget state and is restored on the next visit. Default: `false`.
   *
   * Keyboard: focus the FAB, hold Shift + Arrow keys to move in 10 px steps.
   */
  draggableFab?: boolean;
  /**
   * Keyboard shortcut that opens the widget from anywhere on the page.
   *
   * - `string` — a combo like `'alt+shift+k'`, `'ctrl+alt+a'`, `'f2'`. Tokens
   *   are case-insensitive and joined with `+`. Supported modifiers:
   *   `alt`, `ctrl`, `shift`, `meta`. Exactly one non-modifier key is required.
   * - `false` — disable the shortcut entirely. Useful when the default clashes
   *   with a host's own A11y hotkey or a browser / extension binding.
   *
   * A letter or digit key matches by its character and by its physical key
   * (`KeyboardEvent.code`), so `alt+shift+k` also works where Option (macOS)
   * or a Cyrillic, Greek, … layout turns K into another character. Combos
   * with both `ctrl` and `alt` match by character only: Windows reports
   * AltGr as Ctrl+Alt, and AltGr combos type characters such as "ą" or "@".
   * The FAB exposes the active combo as `aria-keyshortcuts` and tooltip.
   *
   * Invalid strings emit a `console.warn` when `debug: true` and the shortcut
   * is disabled (no fallback to another combo — the host's choice is respected).
   *
   * Default: `'alt+shift+k'` (up to 1.5: `'ctrl+alt+a'`, which is VoiceOver's
   * "read all" on macOS, VO = Control+Option). Alt+Shift+K is bound by none
   * of NVDA, JAWS, VoiceOver, TalkBack (default keymap), Chrome, Edge,
   * Firefox or ChromeOS; Alt+Shift+A is taken by Chrome, Edge and ChromeOS
   * ("focus inactive dialog"). Hosts that set `'ctrl+alt+a'` keep it.
   *
   * @example Function-key style
   * ```ts
   * { keyboardShortcut: 'f2' }
   * ```
   *
   * @example Disable completely
   * ```ts
   * { keyboardShortcut: false }
   * ```
   */
  keyboardShortcut?: string | false;
  /** When true, the FAB is hidden in print media (`@media print`). Default: `true`. */
  hideOnPrint?: boolean;
  /**
   * How the `fontSize` feature scales the page (PLAT-02).
   *
   * - `'zoom'` (default): CSS `zoom` on `<body>`, like browser zoom. Every
   *   length scales once, px text included; host scripts that place
   *   elements in `<body>` from `getBoundingClientRect()` or pointer
   *   coordinates (Bootstrap 5 tooltips, Popper 2, Floating UI up to
   *   1.8.0) put them off by the factor, and content sized in `vw` can
   *   overflow.
   * - `'rem'`: the root font size instead, from the page's own (read once
   *   when the setting applies). Text sized in rem, em or % scales, text
   *   sized in px does not; nothing is offset and nothing overflows.
   *
   * Any other value: `'zoom'` (with `debug: true`, a warning). Read by the
   * prepaint script too, so it must be set before that runs.
   */
  textSizeMode?: TextSizeMode;

  // ─── debug ────────────────────────────────────────────────────────
  /**
   * When true, normally-silent failures (localStorage quota, malformed
   * persisted state, failed core fetch) emit `console.warn`. Production
   * bundles should keep this `false` (default) to avoid noise.
   */
  debug?: boolean;
}

export interface ProfilePreset {
  features?: Partial<Record<FeatureId, boolean>>;
  fontSizeLevel?: number;
  lineHeightLevel?: number;
  letterSpacingLevel?: number;
  contrastMode?: ContrastMode;
}

export const PROFILES: Record<ProfileId, ProfilePreset> = {
  easierToSee: {
    features: {
      fontSize: true,
      contrast: true,
      highlightLinks: true,
      focusOutline: true,
      bigCursor: true,
    },
    fontSizeLevel: 1.4,
    contrastMode: 'high',
  },
  easierToOperate: {
    features: { bigCursor: true, focusOutline: true, pauseAnimations: true },
  },
  easierToRead: {
    features: {
      dyslexiaFont: true,
      lineHeight: true,
      letterSpacing: true,
      readingGuide: true,
    },
    lineHeightLevel: 1.8,
    letterSpacingLevel: 0.05,
  },
  reduceMotion: {
    features: { pauseAnimations: true, grayscale: true },
  },
  fewerDistractions: {
    features: { readingMask: true, pauseAnimations: true, focusOutline: true },
  },
};
