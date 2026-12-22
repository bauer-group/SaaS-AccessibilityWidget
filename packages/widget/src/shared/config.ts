import { POSITIONS, type Position, type WidgetConfig } from '../types/widget.js';

/**
 * The localStorage key of the visitor's settings: the trimmed `storageKey`,
 * the default for an absent or blank one. The loader reads the key the core
 * writes, so both resolve it here.
 */
export const storageKeyOf = (key: WidgetConfig['storageKey']): string =>
  (key === undefined ? '' : String(key).trim()) || 'accessibility-widget';

/**
 * Whether `v` is a plain CSS colour: the only primaryColor the loader sets
 * as --aw-primary and the core resolves (SEC-07). CSS.supports() alone does
 * not tell: a value with a substitution function (var(), env(), attr(),
 * if(), a custom --function()) is valid at parse time for every property,
 * whatever its arguments, so `var(--x,url(/beacon.png))` passes as a colour.
 * These functions, any `--` and any backslash (an escape spells `v\61r(`)
 * are rejected; a plain colour needs none of them.
 */
export const isPlainColor = (v: unknown): v is string =>
  typeof v === 'string' && CSS.supports('color', v) && !/\\|(?:var|env|attr|if)\(|--/i.test(v);

/** The configured FAB corner, `bottom-right` for an absent or unknown one. */
export const positionOf = (position: unknown): Position =>
  (POSITIONS as readonly unknown[]).includes(position) ? (position as Position) : 'bottom-right';
