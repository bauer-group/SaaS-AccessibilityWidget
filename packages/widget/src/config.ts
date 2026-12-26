import {
  FEATURE_IDS,
  POSITIONS,
  type FeatureId,
  type WidgetConfig,
  type Position,
  type TextSizeMode,
} from './types/widget.js';
import { isLocale, type Locale } from './types/locale.js';
import { resolveLocale as uiLocale } from './shared/locale.js';
import { isPlainColor, positionOf, storageKeyOf } from './shared/config.js';
import { warnIfDebug } from './util/debug.js';
import { safeUrl } from './util/url.js';

/**
 * Fully-resolved config with no optional fields — every loader / panel /
 * feature call site can rely on the presence of every key.
 */
export interface ResolvedConfig {
  corePath: string;
  coreIntegrity: string | null;
  locale: Locale;
  position: Position;
  offset: { x: number; y: number };
  zIndex: number;
  primaryColor: string;
  buttonLabel: string | null;
  storageKey: string;
  initialFeatures: Readonly<Partial<Record<FeatureId, boolean>>>;
  disabledFeatures: ReadonlySet<FeatureId>;
  statementUrl: string | null;
  feedbackUrl: string | null;
  easyLanguageUrl: string | null;
  signLanguageUrl: string | null;
  disclaimer: string | null;
  hidePoweredBy: boolean;
  draggableFab: boolean;
  hideOnPrint: boolean;
  textSizeMode: TextSizeMode;
  debug: boolean;
}

const DEFAULTS = {
  corePath: '/accessibility-widget/accessibility-widget-core.min.js',
  offset: { x: 20, y: 20 },
  zIndex: 2_147_483_646,
  primaryColor: '#0058a3',
  draggableFab: false,
  hideOnPrint: true,
  debug: false,
} as const;

export function resolveConfig(input: WidgetConfig | undefined, navLang: string): ResolvedConfig {
  const cfg = input ?? {};
  const debug = cfg.debug ?? DEFAULTS.debug;
  // PLAT-04: the widget CSS is in the core since 2.0; no stylesheet loads.
  if (debug && (cfg.cssPath !== undefined || cfg.cssIntegrity !== undefined))
    warnIfDebug('config.cssPath and config.cssIntegrity are ignored: the CSS is in the core');

  return {
    corePath: cfg.corePath ?? DEFAULTS.corePath,
    coreIntegrity: cfg.coreIntegrity ?? null,
    locale: resolveLocale(cfg, navLang, debug),
    position: resolvePosition(cfg.position, debug),
    offset: resolveOffset(cfg.offset, debug),
    zIndex: resolveZIndex(cfg.zIndex, debug),
    primaryColor: resolvePrimaryColor(cfg.primaryColor, debug),
    buttonLabel: cfg.buttonLabel ?? null,
    storageKey: resolveStorageKey(cfg.storageKey, debug),
    initialFeatures: resolveInitialFeatures(cfg.initialFeatures, debug),
    disabledFeatures: resolveDisabledFeatures(cfg.disabledFeatures, debug),
    statementUrl: resolveUrl('statementUrl', cfg, debug),
    feedbackUrl: resolveUrl('feedbackUrl', cfg, debug),
    easyLanguageUrl: resolveUrl('easyLanguageUrl', cfg, debug),
    signLanguageUrl: resolveUrl('signLanguageUrl', cfg, debug),
    disclaimer: resolveDisclaimer(cfg.disclaimer),
    hidePoweredBy: Boolean(cfg.hidePoweredBy),
    draggableFab: cfg.draggableFab ?? DEFAULTS.draggableFab,
    hideOnPrint: cfg.hideOnPrint ?? DEFAULTS.hideOnPrint,
    textSizeMode: resolveTextSizeMode(cfg.textSizeMode, debug),
    debug,
  };
}

// ─── individual field resolvers ──────────────────────────────────────

// Locale, position and storage key are resolved in shared/ (ARCH-11): the
// loader resolves them too, before the core loads, and must agree.

function resolveLocale(
  { locale, fallbackLocale }: WidgetConfig,
  navLang: string,
  debug: boolean,
): Locale {
  if (debug && locale && locale !== 'auto' && !isLocale(locale))
    warnIfDebug(`config.locale "${String(locale)}" is not supported; falling back to auto-detect`);
  if (debug && fallbackLocale !== undefined && !isLocale(fallbackLocale))
    warnIfDebug(`config.fallbackLocale "${String(fallbackLocale)}" is not supported; using 'en'`);
  return uiLocale(locale, fallbackLocale, navLang);
}

function resolvePosition(requested: WidgetConfig['position'], debug: boolean): Position {
  if (debug && requested && positionOf(requested) !== requested)
    warnIfDebug(
      `config.position "${String(requested)}" is not one of ${POSITIONS.join(', ')}; using default`,
    );
  return positionOf(requested);
}

function resolveOffset(
  requested: WidgetConfig['offset'],
  debug: boolean,
): { x: number; y: number } {
  if (!requested) return { ...DEFAULTS.offset };
  const x = finiteOr(requested.x, DEFAULTS.offset.x, 'config.offset.x', debug);
  const y = finiteOr(requested.y, DEFAULTS.offset.y, 'config.offset.y', debug);
  return { x, y };
}

function resolveZIndex(requested: WidgetConfig['zIndex'], debug: boolean): number {
  return finiteOr(requested, DEFAULTS.zIndex, 'config.zIndex', debug);
}

/**
 * A plain CSS colour, with the check the loader applies before it sets
 * --aw-primary (SEC-07, shared/config.ts: no var() or other substitution
 * function, no escape); the default for anything else.
 */
function resolvePrimaryColor(requested: WidgetConfig['primaryColor'], debug: boolean): string {
  if (requested === undefined) return DEFAULTS.primaryColor;
  if (isPlainColor(requested)) return requested.trim();
  if (debug)
    warnIfDebug(
      `config.primaryColor "${String(requested)}" is not a plain CSS colour; using default`,
    );
  return DEFAULTS.primaryColor;
}

/** 'rem' or 'zoom', as the loader and the prepaint script read it (`=== 'rem'`). */
function resolveTextSizeMode(
  requested: WidgetConfig['textSizeMode'],
  debug: boolean,
): TextSizeMode {
  if (requested === 'rem') return 'rem';
  if (debug && requested !== undefined && requested !== 'zoom')
    warnIfDebug(`config.textSizeMode "${String(requested)}" is not 'zoom' or 'rem'; using 'zoom'`);
  return 'zoom';
}

function resolveStorageKey(requested: WidgetConfig['storageKey'], debug: boolean): string {
  if (debug && requested !== undefined && !String(requested).trim())
    warnIfDebug('config.storageKey is empty; using default');
  return storageKeyOf(requested);
}

function resolveInitialFeatures(
  requested: WidgetConfig['initialFeatures'],
  debug: boolean,
): Readonly<Partial<Record<FeatureId, boolean>>> {
  if (!requested) return Object.freeze({});
  const valid: Partial<Record<FeatureId, boolean>> = {};
  const validIds = new Set<string>(FEATURE_IDS);
  for (const [key, value] of Object.entries(requested)) {
    if (!validIds.has(key)) {
      if (debug) warnIfDebug(`config.initialFeatures: unknown feature id "${key}" ignored`);
      continue;
    }
    valid[key as FeatureId] = Boolean(value);
  }
  return Object.freeze(valid);
}

function resolveDisabledFeatures(
  requested: WidgetConfig['disabledFeatures'],
  debug: boolean,
): ReadonlySet<FeatureId> {
  if (!requested) return new Set();
  const result = new Set<FeatureId>();
  const validIds = new Set<string>(FEATURE_IDS);
  for (const id of requested) {
    if (!validIds.has(id)) {
      if (debug) warnIfDebug(`config.disabledFeatures: unknown feature id "${id}" ignored`);
      continue;
    }
    result.add(id);
  }
  return result;
}

function resolveDisclaimer(requested: WidgetConfig['disclaimer']): string | null {
  if (requested === undefined || requested === null) return null;
  const trimmed = String(requested).trim();
  return trimmed || null;
}

function resolveUrl(
  field: 'statementUrl' | 'feedbackUrl' | 'easyLanguageUrl' | 'signLanguageUrl',
  cfg: WidgetConfig,
  debug: boolean,
): string | null {
  // Allowlist (http/https/mailto + relative) instead of a scheme blocklist:
  // the host may interpolate user input, and the value ends up in an href.
  const safe = safeUrl(cfg[field]);
  const raw = String(cfg[field] ?? '').trim();
  if (!safe && raw && debug)
    warnIfDebug(
      `config.${field} "${raw}" is not an absolute http(s)/mailto URL or a relative path; ignoring`,
    );
  return safe;
}

function finiteOr(value: unknown, fallback: number, label: string, debug: boolean): number {
  if (value === undefined || value === null) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) {
    // The raw value goes to the console as is: any object stays inspectable.
    if (debug) warnIfDebug(`${label} is not a finite number; using ${fallback}`, value);
    return fallback;
  }
  return n;
}
