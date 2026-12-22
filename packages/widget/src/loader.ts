/*!
 * BAUER GROUP Accessibility Widget — Loader (IIFE)
 * SPDX-License-Identifier: AGPL-3.0-only · © 2026 BAUER GROUP
 * AGPL-3.0-only or commercial (info@ge.bauer-group.com) — see LICENSE / LICENSING.md
 */
/*
 * (Regular comment, not part of the shipped `/*!` license banner.)
 * Responsibilities:
 *   1. Read persisted preferences and apply them as soon as it runs (before
 *      first paint when it runs in <head>), unless the prepaint script of
 *      its build already did (prepaint.ts).
 *   2. Inject critical CSS for data-attribute based features.
 *   3. Render the FAB (Floating Action Button) once <body> is parsed.
 *   4. Lazy-load the core bundle on first user intent (click / keyboard shortcut).
 *
 * Imports only tiny modules shared with the core (critical CSS, src/shared/,
 * events) — never the panel or i18n code, to keep the bundle small.
 */
import {
  SUPPORTED_LOCALES,
  type Locale,
  type WidgetConfig,
  type WidgetState,
} from './types/index.js';
import type { AccessibilityWidgetApi } from './types/global.js';
import { CRITICAL_CSS, FAB_CSS } from './styles/critical.js';
import { applyHostEffects } from './shared/host-effects.js';
import { readStored, sanitizeState } from './shared/state.js';
import { resolveLocale } from './shared/locale.js';
import { isPlainColor, positionOf, storageKeyOf } from './shared/config.js';
import {
  dispatchWidgetEvent,
  onWidgetEvent,
  type WidgetEventMap,
  type WidgetEventName,
} from './util/events.js';
import { readGlobalConfig } from './util/global-config.js';
import { onceIdle } from './util/dom.js';

type CoreApi = NonNullable<Window['AccessibilityWidgetCore']>;

const userCfg: WidgetConfig = readGlobalConfig();

/**
 * The script element running this loader. Only set during the initial,
 * synchronous execution of a classic script, so it is read at top level.
 * Read through the Document.prototype getter (SEC-02): document named
 * properties shadow built-ins, so an injected <img name="currentScript">
 * would otherwise stand in for it, and its src would pick the core URL.
 * Only a real HTML <script> counts (not an SVG one either).
 */
const csDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'currentScript');
const cs: unknown = csDesc && csDesc.get ? csDesc.get.call(document) : document.currentScript;
const me = cs instanceof HTMLScriptElement ? cs : null;
/**
 * CSP nonce of the loader tag (SEC-02), passed on to the elements the loader
 * adds: the core <script>, the stylesheet <link> and the critical-CSS <style>
 * fallback. `.nonce` still returns it after the browser hid the attribute.
 * '' (no nonce) when there is no loader <script>, e.g. in a bundle.
 */
const nonce = (me && me.nonce) || '';

/**
 * Directory the default core + CSS are loaded from: the loader's own
 * directory. MUST run synchronously at top level — `document.currentScript`
 * is only set during the initial execution of a classic script.
 *
 * Returns `undefined` (→ legacy root-relative `/accessibility-widget/`
 * default) when there is no loader `<script src>` to anchor on: loader
 * bundled into an app bundle (currentScript is the app's script, wrong file
 * name), inlined (`src` is ''), or run as a module (currentScript is null).
 *
 * On the official CDN the floating `v<major>/` alias maps to the immutable
 * `<version>/` sibling, so a cached older floating loader always pairs with
 * the core + CSS of its own build (and the SRI baked into it).
 */
function loaderBase(): string | undefined {
  // `.src` is the resolved absolute URL.
  const src = me && me.src;
  let dir = src && /^([^?#]*\/)accessibility-widget-loader(\.min)?\.js([?#]|$)/.exec(src)?.[1];
  const alias = '/v' + __AW_VERSION__.split('.')[0] + '/';
  if (dir && dir.startsWith(__AW_CDN_ORIGIN__ + '/') && dir.endsWith(alias)) {
    dir = dir.slice(0, 1 - alias.length) + __AW_VERSION__ + '/';
  }
  return dir || undefined;
}

const base = loaderBase();
// Baked SRI pins the derived default URLs to this exact build — only on the
// official CDN, whose <version>/ roots are immutable (and which sends CORS,
// which SRI requires). Self-hosted files keep fixed, mutable names: a cached
// older loader would block a newer core, and an optimizer rewriting the
// bytes would block it for good.
const pinDefaults = !!base && base.startsWith(__AW_CDN_ORIGIN__ + '/');
const assetUrl = (file: string): string => (base || '/accessibility-widget/') + file;
const bakedSri = (userPath: string | undefined, sri: string): string | null =>
  (userPath === undefined && pinDefaults && sri) || null;

const cfg = {
  corePath: userCfg.corePath ?? assetUrl('accessibility-widget-core.min.js'),
  cssPath: userCfg.cssPath ?? assetUrl('accessibility-widget.min.css'),
  // Resolved like the core does (src/shared/), so the loader reads the key
  // the core writes and puts the FAB in the corner the panel opens at.
  position: positionOf(userCfg.position),
  storageKey: storageKeyOf(userCfg.storageKey),
  draggableFab: Boolean(userCfg.draggableFab),
  debug: Boolean(userCfg.debug),
  // A host-supplied integrity always wins; the baked one only covers the
  // derived default URLs, never a host-supplied corePath / cssPath.
  coreIntegrity: userCfg.coreIntegrity ?? bakedSri(userCfg.corePath, __AW_CORE_SRI__),
  cssIntegrity: userCfg.cssIntegrity ?? bakedSri(userCfg.cssPath, __AW_CSS_SRI__),
  initialFeatures: userCfg.initialFeatures ?? null,
  // Alt+Shift+K (ARCH-05): Ctrl+Alt+A was VoiceOver's "read all" (VO =
  // Control+Option) and AltGr+A on Windows. See keyboardShortcut in
  // types/widget.ts for the collision check.
  keyboardShortcut:
    userCfg.keyboardShortcut === undefined ? 'alt+shift+k' : userCfg.keyboardShortcut,
};

/** textSizeMode 'rem' (PLAT-02): text size scales the root font size, not <body>. */
const remText = userCfg.textSizeMode === 'rem';

const { primaryColor, zIndex } = userCfg;
const offset = userCfg.offset || {};
/**
 * The configured custom properties the critical CSS reads: [name, value,
 * whether it is set]. Only configured, valid ones, so a default embed
 * leaves <html> alone and the CSS default applies for anything else. The
 * colour must be a plain one, checked as the core checks it (SEC-07,
 * shared/config.ts): a custom property takes any balanced value, and a
 * word, or a var() that falls back to one, makes the FAB transparent.
 */
const PROPS: [string, unknown, boolean][] = [
  ['primary', primaryColor, isPlainColor(primaryColor)],
  ['print', 'flex', userCfg.hideOnPrint === false],
  ['z', zIndex, Number.isFinite(zIndex)],
  ['ox', offset.x, Number.isFinite(offset.x)],
  ['oy', offset.y, Number.isFinite(offset.y)],
];

/** Debug-only console warning, prefixed `[aw]`. */
const warn = (msg: string, ...details: unknown[]): unknown =>
  cfg.debug && console.warn('[aw] ' + msg, ...details);

interface ShortcutSpec {
  /** Modifier bits: ctrl 1, alt 2, shift 4, meta 8 (see `modifierMask`). */
  mods: number;
  key: string;
  /** KeyboardEvent.code of a letter or digit key (`KeyK`, `Digit1`). */
  code?: string;
  /** The combo in aria-keyshortcuts syntax, e.g. `Alt+Shift+K`. */
  aria: string;
}

const MODIFIERS = ['ctrl', 'alt', 'shift', 'meta'];
const capitalize = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
const modifierMask = (e: KeyboardEvent): number =>
  (e.ctrlKey ? 1 : 0) | (e.altKey ? 2 : 0) | (e.shiftKey ? 4 : 0) | (e.metaKey ? 8 : 0);

/**
 * Parse an `alt+shift+k`-style shortcut spec into a matchable structure.
 * Returns `null` for `false`, empty specs, duplicate non-modifier keys,
 * or specs missing a non-modifier key. Tokens are case-insensitive.
 */
function parseShortcut(spec: string | false | undefined): ShortcutSpec | null {
  if (!spec) return null;
  const out: ShortcutSpec = { mods: 0, key: '', aria: '' };
  let keyName = '';
  for (const raw of spec.split('+')) {
    const p = raw.toLowerCase();
    const bit = MODIFIERS.indexOf(p);
    if (bit >= 0) {
      out.mods |= 1 << bit;
      out.aria += (bit ? capitalize(p) : 'Control') + '+';
    } else if (p && !out.key) {
      out.key = p;
      // One character: a letter or digit key. Its code names the physical
      // key, so the combo works whatever layout is active (Option on macOS
      // and Cyrillic, Greek, … layouts change e.key, not e.code).
      if (p.length < 2) out.code = (p > '9' ? 'Key' : 'Digit') + p.toUpperCase();
      keyName = capitalize(raw);
    } else if (p) return null;
  }
  out.aria += keyName;
  return out.key ? out : null;
}

/**
 * Whether `e` is the shortcut `s`: the same modifiers, and the key either by
 * its character (`e.key`, as up to 1.5) or by its physical position
 * (`e.code`). A Ctrl+Alt combo matches only by character: Windows reports
 * AltGr as Ctrl+Alt, and matching AltGr+A or AltGr+Q by position would
 * swallow the "ą" of Polish or the "@" of German keyboards.
 */
function matchesShortcut(e: KeyboardEvent, s: ShortcutSpec): boolean {
  return (
    modifierMask(e) === s.mods &&
    // String(): autofill fires keydown events without a key or code. A combo
    // without a letter or digit (F2, Escape) has no code to compare.
    (String(e.key).toLowerCase() === s.key || (!!s.code && (s.mods & 3) < 3 && e.code === s.code))
  );
}

/** One string per entry of tuple `T`. */
type StringPer<T extends readonly unknown[]> = { [I in keyof T]: string };

/**
 * The FAB's built-in name per locale, in the order of SUPPORTED_LOCALES (an
 * array: the locale list ships in the loader anyway, for the state checks).
 */
const LABELS: StringPer<typeof SUPPORTED_LOCALES> = [
  'Barrierefreiheit einstellen', // de
  'Accessibility settings', // en
  'Réglages d’accessibilité', // fr
  'Ajustes de accesibilidad', // es
  'Impostazioni di accessibilità', // it
  'Ustawienia dostępności', // pl
  'Erişilebilirlik ayarları', // tr
  'إعدادات إمكانية الوصول', // ar
  '无障碍设置', // zh
  'सुगम्यता सेटिंग्स', // hi
  'Definições de acessibilidade', // pt
  'অ্যাক্সেসযোগ্যতা সেটিংস', // bn
  'Настройки доступности', // ru
  'アクセシビリティ設定', // ja
  '접근성 설정', // ko
  'Cài đặt trợ năng', // vi
  'تنظیمات دسترس‌پذیری', // fa
  'رسائی کی ترتیبات', // ur
  'การตั้งค่าการเข้าถึง', // th
  'Pengaturan aksesibilitas', // id
  'הגדרות נגישות', // he
  'Toegankelijkheidsinstellingen', // nl
  'Tillgänglighetsinställningar', // sv
  'Nastavení přístupnosti', // cs
  'Ρυθμίσεις προσβασιμότητας', // el
  'Akadálymentességi beállítások', // hu
  'Setări de accesibilitate', // ro
  'Налаштування доступності', // uk
  'Pieejamības iestatījumi', // lv
  'Настройки за достъпност', // bg
  'Postavke pristupačnosti', // hr
  'Tilgængelighedsindstillinger', // da
  'Juurdepääsetavuse seaded', // et
  'Saavutettavuusasetukset', // fi
  'Socruithe inrochtaineachta', // ga
  'Prieinamumo nustatymai', // lt
  'Issettjar tal-aċċessibbiltà', // mt
  'Nastavenia prístupnosti', // sk
  'Nastavitve dostopnosti', // sl
];

/**
 * A flag global that a script of the widget set (SEC-02): an own property
 * of window. Markup defines named properties too (DOM clobbering), but on
 * the window's prototype chain, as does a polluted Object.prototype (from
 * a bug elsewhere on the page), so neither counts.
 */
function flag(name: string): unknown {
  const own = Object.getOwnPropertyDescriptor(window, name);
  return own && own.value;
}
/**
 * A second loader tag on the page boots nothing and leaves the public API
 * alone (its own core promise and Trusted Types policy would collide with
 * the first copy's); it only asks the first copy to mount(), which changes
 * nothing while the widget is mounted. `=== true`: an element is no flag.
 */
const isFirstCopy = flag('__accessibilityWidgetLoaded') !== true;
/**
 * Whether the prepaint script of this build ran (prepaint.ts): it injected
 * the host rules of the critical CSS and applied the stored state, so the
 * loader adds only the FAB rules. `===` the version: another build's
 * script may have injected other rules.
 */
const prepainted = flag('__accessibilityWidgetPrepaint') === __AW_VERSION__;

/**
 * Owns every listener the loader adds outside the FAB while the widget is
 * mounted (PLAT-11): destroy() aborts it. null while it is not mounted.
 */
let mounted: AbortController | null = null;
/** The FAB while it is rendered. */
let fab: HTMLButtonElement | null = null;
/** The critical CSS as added: an adopted sheet, or the <style> fallback. */
let criticalCss: CSSStyleSheet | HTMLStyleElement | undefined;
/** The core once loaded, and the <script> that loaded it. */
let core: CoreApi | undefined;
let coreScript: HTMLScriptElement | undefined;
/** Whether the stored state's effects are on <html>: the prepaint script's, at first. */
let effectsShown = prepainted;
/**
 * Watches <html> and <body> for the host replacing or emptying <body>
 * (PLAT-11); attach() runs in the next frame, once for any number of
 * changes.
 */
let frame = 0;
const observer = new MutationObserver(() => {
  frame ||= requestAnimationFrame(attach);
});

if (isFirstCopy) {
  window.__accessibilityWidgetLoaded = true;
  mount();
}

/**
 * Mount the widget, in two steps (ARCH-03). The critical CSS and the stored
 * state's effects need only <html>, so they apply as soon as the loader
 * runs: in <head>, that is before first paint. The FAB needs <body>: it
 * renders at DOMContentLoaded, or at once when the document is already
 * parsed (a deferred loader). While mounted it only puts back what the
 * host removed (attach()); after destroy() it mounts the widget again,
 * with the settings stored by then.
 */
function mount(): void {
  if (mounted) return attach();
  const { signal } = (mounted = new AbortController());
  injectCriticalCSS(prepainted ? FAB_CSS : CRITICAL_CSS);
  addEventListener('storage', onStorage, { signal });
  const stored = readStored(cfg.storageKey, readFailed) as Partial<WidgetState> | null;
  const state = stateOf(stored);
  // Validated and projected like the core does (src/shared/).
  if (state && !effectsShown) applyHostEffects(state, remText);
  effectsShown = false;
  const show = (): void => {
    renderFab(state, signal);
    watch();
    // textSizeMode 'rem' (PLAT-02): the page's own root font size read
    // again, now that the page's styles apply. The prepaint script or a
    // loader tag in <head> can run before its stylesheets and read the
    // browser's default instead.
    if (remText && state) {
      const html = document.documentElement;
      html.removeAttribute('data-aw-font-mode');
      html.style.removeProperty('--aw-root-fs');
      applyHostEffects(state, true);
    }
    // After destroy(), a loaded core puts back what only it applies: the
    // reading aids and the script part of pause animations.
    if (core) core.apply();
    // Saved by the core, which always writes `oversized` with the features
    // (V1-03).
    if (warmCore(state, !!stored && !!stored.features && 'oversized' in stored)) {
      onceIdle(() => {
        if (mounted)
          loadCore().catch(() => {
            /* silent — user can click FAB to retry */
          });
      });
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', show, { once: true, signal });
  } else {
    show();
  }
}

/**
 * Remove the widget from the page (PLAT-11): the FAB, the core's panel,
 * reading aids and speech, the critical CSS, the stylesheet and core
 * <script> it added to <head>, every attribute and custom property it set
 * on <html>, its listeners. The stored settings, the loaded core and the
 * Trusted Types policy stay, so mount() brings it back. The prepaint
 * script's sheet stays too: each of its rules needs an attribute on <html>.
 */
function destroy(): void {
  if (!mounted) return;
  mounted.abort();
  mounted = null;
  observer.disconnect();
  cancelAnimationFrame(frame);
  frame = 0;
  if (core) core.destroy();
  // A core <script> still loading runs anyway: its onload removes it.
  const script = core && coreScript;
  for (const el of [fab, criticalCss, script, document.querySelector('link[data-aw-css]')]) {
    if (el instanceof Element) el.remove();
  }
  fab = null;
  if (!(criticalCss instanceof Element)) {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== criticalCss);
  }
  applyHostEffects(sanitizeState(null));
  setProps(false);
  // Read first: Chromium writes the attribute lazily, and removing it
  // unread left a style="" behind.
  const html = document.documentElement;
  if (html.getAttribute('style') === '') html.removeAttribute('style');
}

/**
 * Another tab or window of this origin changed the stored settings
 * (PLAT-11): show them here too, read back through the checks the core
 * uses (src/shared/). A null key is localStorage.clear(). Writes nothing,
 * so two tabs never echo each other's changes.
 */
function onStorage(e: StorageEvent): void {
  // `mounted` too where listeners ignore their signal (Safari < 15).
  if (!mounted || (e.key !== null && e.key !== cfg.storageKey)) return;
  const s = sanitizeState(readStored(cfg.storageKey, readFailed), cfg.initialFeatures);
  const p = s.fabPosition;
  if (fab) {
    fab.className = 'aw-fab aw-fab--' + (s.fabCorner || cfg.position);
    if (p) setFabPos(fab, p.x, p.y);
    else fab.removeAttribute('data-aw-fab-pos');
  }
  if (core) return core.sync();
  applyHostEffects(s, remText);
  if (warmCore(s, false)) {
    loadCore().catch(() => {
      /* silent — user can click FAB to retry */
    });
  }
  dispatchWidgetEvent('stateChange', { state: s });
}

/** Observe the childList of <html> and of the <body> in place now, no subtree. */
function watch(): void {
  observer.disconnect();
  observer.observe(document.documentElement, { childList: true });
  observer.observe(document.body, { childList: true });
}

/**
 * Put back what the host removed (PLAT-11). SPA navigation replaces or
 * empties <body> (Turbo, htmx), which took the FAB, the panel and the
 * reading aids with it; Astro's view transitions also reset the
 * attributes of <html> and drop the <head> elements the next page lacks.
 * Idempotent: with the FAB in place it only lets the core check its own
 * nodes. The records of its own insertions are dropped, so it never
 * triggers itself.
 */
function attach(): void {
  frame = 0;
  const body = document.body;
  if (!fab || !body) return;
  if (!fab.isConnected) {
    body.appendChild(fab);
    watch();
    setProps(true);
    const s = readState();
    if (s) applyHostEffects(s, remText);
    if (criticalCss instanceof Element && !criticalCss.isConnected) {
      document.head.appendChild(criticalCss);
    }
    // Adds the stylesheet again when it is gone; the core stays loaded.
    if (core) void loadCore();
  }
  if (core) core.mount();
  observer.takeRecords();
}

// Function declarations, not consts: mount() runs before the module body
// below it has.
function readFailed(err: unknown): void {
  warn('loader.readState failed', err);
}

/**
 * The state in force, validated by the core's rules (shared/state.ts): the
 * stored one; without stored features the host's `initialFeatures`, as the
 * state of a first visit, in memory only: the loader stores nothing (V1-03).
 * null when there is neither.
 */
function stateOf(stored: unknown): WidgetState | null {
  return stored || cfg.initialFeatures ? sanitizeState(stored, cfg.initialFeatures) : null;
}

function readState(): WidgetState | null {
  return stateOf(readStored(cfg.storageKey, readFailed));
}

/**
 * Whether to load the core in idle time: when a feature is on that only the
 * core applies — reading mask, reading guide, the script part of pause
 * animations — so it comes back after a reload without the panel (ARCH-06),
 * also from initialFeatures; and, so that the panel opens at once, when the
 * visitor `saved` settings with a feature on. Neither the initialFeatures
 * (in memory) nor the seed a loader up to 1.5 stored count as saved
 * (V1-03); the session-only read aloud and structure navigation 1.5 stored
 * are off once validated. CSS-only features need no core: the loader
 * applies them.
 */
function warmCore(s: WidgetState | null, saved: boolean): boolean {
  return (
    !!s &&
    Object.entries(s.features).some(
      ([id, on]) => on && (saved || /^(readingMask|readingGuide|pauseAnimations)$/.test(id)),
    )
  );
}

/**
 * Inject the static critical CSS (`css`: all of it, or the FAB rules after
 * the prepaint script) CSP-safely (SEC-02): as a constructed stylesheet,
 * which style-src does not restrict in Chromium, Firefox or WebKit; without
 * constructable stylesheets as a <style> carrying the loader's nonce (or
 * allowed by the published sha256 hash). The prepaint script never runs
 * there, so the <style> always holds all of it.
 *
 * The configured values go to custom properties on <html> via CSSOM, which
 * CSP allows; only configured, valid ones (PROPS), so a default embed
 * leaves <html> alone and the CSS default applies for any other.
 */
function injectCriticalCSS(css: string): void {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    // Throws where the array is frozen (Chromium < 99): <style> then.
    document.adoptedStyleSheets.push((criticalCss = sheet));
  } catch {
    const style = (criticalCss = document.createElement('style'));
    style.id = 'aw-critical-css';
    style.nonce = nonce;
    style.textContent = CRITICAL_CSS;
    (document.head || document.documentElement).appendChild(style);
  }
  setProps(true);
}

/** Set (`on`) or remove the configured custom properties on <html>. */
function setProps(on: boolean): void {
  const style = document.documentElement.style;
  for (const [name, value, ok] of PROPS) {
    if (!ok) continue;
    if (on) style.setProperty('--aw-' + name, value as string);
    else style.removeProperty('--aw-' + name);
  }
}

function renderFab(s: WidgetState | null, signal: AbortSignal): void {
  // Runtime override wins: setLocale() persists the visitor's choice to
  // state.locale, so the FAB label matches the language the panel will
  // render in. Then the core's rule (PLAT-09).
  const locale = ((s && s.locale) || resolveLocale(userCfg.locale)) as Locale;
  const label = userCfg.buttonLabel ?? LABELS[SUPPORTED_LOCALES.indexOf(locale)]!;

  const btn = (fab = document.createElement('button'));
  btn.type = 'button';
  // A corner chosen in the panel's position control (A11Y-11) wins over the
  // configured one. Both are validated: they end up in a class name.
  btn.className = 'aw-fab aw-fab--' + ((s && s.fabCorner) || cfg.position);
  btn.setAttribute('aria-label', label);
  // WCAG 3.1.2: the built-in name is in the widget's language, which a
  // configured locale or a visitor's choice can set apart from the page's.
  // A host's own buttonLabel keeps the page language.
  if (!userCfg.buttonLabel) btn.lang = locale;
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-controls', 'aw-panel');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('data-aw-fab', '1');

  // Inline SVG person-icon — programmatic, no innerHTML.
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(svgNs, 'path');
  path.setAttribute(
    'd',
    'M12 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm-6 5 6 2 6-2 .5 1.8L13 10.2v3.2l3.2 7.4-1.7.8L12 15l-2.5 6.6-1.7-.8L11 13.4V10.2L5.5 8.8 6 7z',
  );
  path.setAttribute('fill', 'currentColor');
  svg.appendChild(path);
  btn.appendChild(svg);

  // Busy state via ARIA instead of the `disabled` property: disabling the
  // focused button would drop keyboard focus to <body> mid-load.
  const setBusy = (on: boolean): void => {
    for (const a of ['aria-busy', 'aria-disabled']) {
      if (on) btn.setAttribute(a, 'true');
      else btn.removeAttribute(a);
    }
  };

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    // Ignore repeated activation while the core is still loading.
    if (btn.hasAttribute('aria-busy')) return;
    // Toggle: if the panel is already open, second click closes it.
    // We read aria-expanded off the FAB itself — it's the single source of
    // truth, kept in sync with panel state via the widget's open/close events.
    if (btn.getAttribute('aria-expanded') === 'true') {
      window.AccessibilityWidgetCore?.close();
      return;
    }
    setBusy(true);
    loadPanel()
      .then((core) => {
        setBusy(false);
        // Not after destroy(), which removed this FAB, while the core loaded.
        if (fab !== btn) return;
        btn.setAttribute('aria-expanded', 'true');
        // The core reads the config global itself, fresh on every open.
        core.open({ trigger: btn });
      })
      .catch((err) => {
        setBusy(false);
        if (cfg.debug) console.error('[aw] Core load failed:', err);
      });
  });

  // Keep FAB's aria-expanded in sync when the panel closes by any route
  // (ESC key, X button, programmatic close via AccessibilityWidget.close()).
  // Without this, the toggle logic above would think the panel is still open.
  onWidgetEvent(
    'close',
    () => {
      btn.setAttribute('aria-expanded', 'false');
    },
    signal,
  );
  onWidgetEvent(
    'open',
    () => {
      btn.setAttribute('aria-expanded', 'true');
    },
    signal,
  );

  const shortcut = parseShortcut(cfg.keyboardShortcut);
  if (!shortcut && cfg.keyboardShortcut !== false) {
    warn(`invalid keyboardShortcut: ${cfg.keyboardShortcut}`);
  }
  // Discoverable shortcuts (A11Y-11): aria-keyshortcuts for assistive
  // technology, the same keys as a tooltip (and description) for everyone.
  let keys = '';
  if (shortcut) {
    keys = shortcut.aria;
    btn.setAttribute('aria-keyshortcuts', keys);
    document.addEventListener(
      'keydown',
      (e) => {
        if (matchesShortcut(e, shortcut)) {
          e.preventDefault();
          btn.click();
        }
      },
      { signal },
    );
  }

  if (cfg.draggableFab) {
    attachDragHandlers(btn);
    const p = s && s.fabPosition;
    if (p) setFabPos(btn, p.x, p.y);
    keys += (keys && ', ') + 'Shift+←↑→↓';
  }
  if (keys) btn.title = keys;

  document.body.appendChild(btn);
}

// ─── FAB drag (opt-in via config.draggableFab) ─────────────────────
// Shift+Arrow moves in 10 px steps (WCAG 2.1.1 — no pointer-only interactions).

function setFabPos(btn: HTMLButtonElement, x: number, y: number): void {
  const size = 48;
  const cx = Math.min(Math.max(0, x), Math.max(0, window.innerWidth - size));
  const cy = Math.min(Math.max(0, y), Math.max(0, window.innerHeight - size));
  btn.setAttribute('data-aw-fab-pos', 'custom');
  btn.style.setProperty('--aw-fab-x', cx + 'px');
  btn.style.setProperty('--aw-fab-y', cy + 'px');
}

function persistFab(x: number, y: number): void {
  try {
    const raw = localStorage.getItem(cfg.storageKey);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    parsed.fabPosition = { x, y };
    localStorage.setItem(cfg.storageKey, JSON.stringify(parsed));
  } catch (err) {
    warn('persistFab failed', err);
  }
}

function attachDragHandlers(btn: HTMLButtonElement): void {
  btn.style.touchAction = 'none';
  btn.style.cursor = 'grab';
  let pid = -1;
  let sx = 0;
  let sy = 0;
  let bx = 0;
  let by = 0;
  let moved = false;

  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType !== 'touch') return;
    pid = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    const r = btn.getBoundingClientRect();
    bx = r.left;
    by = r.top;
    moved = false;
    try {
      btn.setPointerCapture(pid);
    } catch {
      /* noop */
    }
  });

  btn.addEventListener('pointermove', (e) => {
    if (pid !== e.pointerId) return;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    e.preventDefault();
    setFabPos(btn, bx + dx, by + dy);
  });

  const finish = (e: PointerEvent): void => {
    if (pid !== e.pointerId) return;
    try {
      btn.releasePointerCapture(pid);
    } catch {
      /* noop */
    }
    pid = -1;
    if (moved) {
      const r = btn.getBoundingClientRect();
      persistFab(r.left, r.top);
      // Swallow the synthetic click so a drag doesn't open the panel.
      btn.addEventListener(
        'click',
        (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
        },
        { capture: true, once: true },
      );
    }
  };
  btn.addEventListener('pointerup', finish);
  btn.addEventListener('pointercancel', finish);

  btn.addEventListener('keydown', (e) => {
    if (!e.shiftKey) return;
    const k = e.key;
    const dx = k === 'ArrowLeft' ? -10 : k === 'ArrowRight' ? 10 : 0;
    const dy = k === 'ArrowUp' ? -10 : k === 'ArrowDown' ? 10 : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    const r = btn.getBoundingClientRect();
    setFabPos(btn, r.left + dx, r.top + dy);
    const final = btn.getBoundingClientRect();
    persistFab(final.left, final.top);
  });
}

/** The Trusted Types surface the loader uses (not in TypeScript's lib.dom). */
interface ScriptUrlPolicy {
  createScriptURL(url: string): unknown;
}
type PolicyFactory = {
  createPolicy(name: string, rules: { createScriptURL(url: string): string }): ScriptUrlPolicy;
};

/**
 * Trusted Types policy "accessibility-widget" for the core <script src>, a
 * Trusted Types sink (SEC-02). Created on first use; null when the page's
 * `trusted-types` directive does not allow the name.
 */
let policy: ScriptUrlPolicy | null | undefined;

/**
 * The core URL as the script sink accepts it: through the policy, which
 * passes exactly the computed core URL and throws for any other, so it can
 * never vouch for a foreign script. Without the policy the plain string —
 * a page enforcing Trusted Types then rejects it unless its default policy
 * accepts it.
 */
function coreScriptUrl(): string {
  const tt = (window as { trustedTypes?: PolicyFactory }).trustedTypes;
  const url = cfg.corePath;
  if (tt && policy === undefined) {
    try {
      policy = tt.createPolicy('accessibility-widget', {
        createScriptURL: (u) => {
          if (u === url) return u;
          throw new TypeError(u);
        },
      });
    } catch (err) {
      policy = null;
      warn('Trusted Types policy failed', err);
      dispatchWidgetEvent('error', { phase: 'trusted-types', url });
    }
  }
  return (policy ? policy.createScriptURL(url) : url) as string;
}

/**
 * Settles when the stylesheet has loaded or failed, at the latest 3 s after
 * it was added. The core and the stylesheet load in parallel, and the core
 * can arrive first (a cold CDN edge cache): the panel waits for this so it
 * does not show unstyled, but a hanging stylesheet request never keeps it
 * closed.
 */
let cssReady: Promise<unknown> = Promise.resolve();

/**
 * Load the core bundle (+ stylesheet) once. A failed attempt is fully undone
 * — failed elements removed, promise cache cleared — so the next click or
 * API call retries instead of replaying the cached rejection forever.
 * The stylesheet is checked on every call, before the cached promise, so a
 * CSS-only failure is retried even after the core has loaded.
 * Failures are reported as `accessibility-widget:error` events.
 */
let corePromise: Promise<CoreApi> | null = null;
function loadCore(): Promise<CoreApi> {
  if (cfg.cssPath && !document.querySelector('link[data-aw-css]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = cfg.cssPath;
    link.setAttribute('data-aw-css', '1');
    link.nonce = nonce;
    if (cfg.cssIntegrity) {
      link.integrity = cfg.cssIntegrity;
      link.crossOrigin = 'anonymous';
    }
    cssReady = new Promise((settle) => {
      link.onload = settle;
      link.onerror = () => {
        link.remove(); // lets the next attempt re-add it
        dispatchWidgetEvent('error', { phase: 'css-load', url: cfg.cssPath });
        settle(0);
      };
      setTimeout(settle, 3000);
    });
    document.head.appendChild(link);
  }
  if (corePromise) return corePromise;
  corePromise = new Promise<CoreApi>((resolve, reject) => {
    const s = (coreScript = document.createElement('script'));
    const fail = (msg: string): void => {
      s.remove();
      reject(new Error(msg));
    };
    // Throws on a page that enforces Trusted Types but refused the policy.
    s.src = coreScriptUrl();
    // No async / defer: a script added by script is async anyway.
    s.nonce = nonce;
    if (cfg.coreIntegrity) {
      s.integrity = cfg.coreIntegrity;
      s.crossOrigin = 'anonymous';
    }
    s.onload = () => {
      core = window.AccessibilityWidgetCore;
      if (!core) return fail('Core loaded but AccessibilityWidgetCore is undefined');
      // Arrived after destroy(): undo what it applied as it ran.
      if (!mounted) {
        core.destroy();
        s.remove();
      }
      resolve(core);
    };
    s.onerror = () => fail(`Failed to load ${cfg.corePath}`);
    document.head.appendChild(s);
  }).catch((err: unknown) => {
    // Any failure, also a synchronous one: forget the attempt so the next
    // click or API call retries instead of replaying the rejection.
    corePromise = null;
    dispatchWidgetEvent('error', { phase: 'core-load', url: cfg.corePath });
    throw err;
  });
  return corePromise;
}

/** The core for opening the panel: loaded, with its stylesheet settled (cssReady). */
function loadPanel(): Promise<CoreApi> {
  const loading = loadCore(); // first: it adds the stylesheet and sets cssReady
  return Promise.all([loading, cssReady]).then(([c]) => c);
}

/*
 * The calls that show or change settings mount a destroyed widget first
 * (PLAT-11): settings never apply without the FAB that undoes them. After
 * a destroy() while the core loaded, they have no effect.
 */
const publicApi: AccessibilityWidgetApi = {
  open(opts?: Parameters<CoreApi['open']>[0]): Promise<void> {
    mount();
    return loadPanel().then((c) => {
      if (mounted) c.open(opts ?? {});
    });
  },
  close(): void {
    window.AccessibilityWidgetCore?.close();
  },
  reset(): void {
    try {
      localStorage.removeItem(cfg.storageKey);
      // The dragged panel position too (A11Y-11).
      localStorage.removeItem(cfg.storageKey + '-pos');
    } catch (err) {
      warn('loader.reset clear failed', err);
    }
    location.reload();
  },
  set(id: string, value: unknown): Promise<void> {
    mount();
    return loadCore().then((c) => {
      if (mounted) c.set(id, value);
    });
  },
  applyProfile(id: string): Promise<boolean> {
    mount();
    return loadCore().then((c) => !!mounted && c.applyProfile(id));
  },
  setLocale(locale: string): Promise<boolean> {
    mount();
    return loadCore().then((c) => !!mounted && c.setLocale(locale));
  },
  mount,
  destroy,
  /**
   * Programmatically move the FAB to viewport-pixel coords (from top-left)
   * or reset to the config-anchor via `null` (which also drops a corner the
   * visitor chose in the panel). Works independently of `draggableFab` —
   * the host is always allowed to set the position.
   */
  setPosition(pos: { x: number; y: number } | null): void {
    const btn = document.querySelector<HTMLButtonElement>('[data-aw-fab]');
    if (!btn) return;
    if (pos === null) {
      btn.removeAttribute('data-aw-fab-pos');
      btn.className = 'aw-fab aw-fab--' + cfg.position;
      btn.style.removeProperty('--aw-fab-x');
      btn.style.removeProperty('--aw-fab-y');
      try {
        const raw = localStorage.getItem(cfg.storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          delete parsed.fabPosition;
          delete parsed.fabCorner;
          localStorage.setItem(cfg.storageKey, JSON.stringify(parsed));
        }
      } catch (err) {
        warn('setPosition(null) clear failed', err);
      }
      return;
    }
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
      warn('setPosition: x and y must be finite numbers');
      return;
    }
    setFabPos(btn, pos.x, pos.y);
    persistFab(pos.x, pos.y);
  },
  getState(): WidgetState | null {
    return readState();
  },
  /**
   * Subscribe to widget lifecycle events. Returns unsubscribe function.
   * Events dispatch as CustomEvent on document — consumers can also use
   * `document.addEventListener('accessibility-widget:<name>', …)` directly.
   */
  on<K extends WidgetEventName>(name: K, handler: (detail: WidgetEventMap[K]) => void): () => void {
    return onWidgetEvent(name, handler);
  },
  version: __AW_VERSION__,
};

if (isFirstCopy) window.AccessibilityWidget = publicApi;
// A second copy, e.g. the loader tag run again after destroy(): the first
// copy mounts. A function comes only from a script, never from markup.
else if (typeof window.AccessibilityWidget?.mount == 'function') window.AccessibilityWidget.mount();
