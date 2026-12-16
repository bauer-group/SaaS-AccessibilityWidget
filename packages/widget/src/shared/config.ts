import { POSITIONS, type Position, type WidgetConfig } from '../types/widget.js';

/**
 * The localStorage key of the visitor's settings: the trimmed `storageKey`,
 * the default for an absent or blank one. The loader reads the key the core
 * writes, so both resolve it here.
 */
export const storageKeyOf = (key: WidgetConfig['storageKey']): string =>
  (key === undefined ? '' : String(key).trim()) || 'accessibility-widget';

/** The configured FAB corner, `bottom-right` for an absent or unknown one. */
export const positionOf = (position: unknown): Position =>
  (POSITIONS as readonly unknown[]).includes(position) ? (position as Position) : 'bottom-right';
