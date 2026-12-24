import type { Position } from './types/index.js';
import type { WidgetOpenOptions } from './types/global.js';

/**
 * What a panel control or an API method asks the core for (ARCH-07). The
 * core's dispatch() is the one place that carries it out: it updates the
 * state, stores it, applies it to the page, updates the open panel,
 * announces the change there and dispatches the events, whoever asked.
 */
export type Action =
  | { type: 'open'; options?: WidgetOpenOptions }
  | { type: 'close' }
  /**
   * A feature on or off, or one of the settable fields: `contrastMode`,
   * the levels, `oversized`, `ttsRate`.
   */
  | { type: 'set'; id: string; value: unknown }
  /** Apply a profile; `toggle` (a panel button) takes an applied one back. */
  | { type: 'profile'; id: string; toggle?: boolean }
  | { type: 'locale'; locale: string }
  /**
   * The FAB to a corner, or back to the configured one (null), with the
   * panel; or to a free position in viewport pixels from the top left.
   */
  | { type: 'position'; to: Position | { x: number; y: number } | null }
  | { type: 'reset' }
  /** Show what another tab stored (PLAT-11); stores nothing. */
  | { type: 'sync' };
