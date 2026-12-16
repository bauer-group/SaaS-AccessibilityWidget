/**
 * Panel drag-to-move — pointer-events based, with pointer capture so the drag
 * survives the cursor leaving the panel. Position is persisted per device via
 * a dedicated localStorage key, intentionally separate from WidgetState so the
 * loader does not touch it before first paint.
 *
 * Keyboard users get an equivalent shortcut (Ctrl+Shift+Arrow) — a draggable
 * accessibility widget with no keyboard path would be self-defeating.
 *
 * The saved position is a preference, not a guarantee (A11Y-01): it is
 * clamped into the viewport on open and whenever the viewport or the panel
 * changes size, without overwriting it, so a panel moved on a large screen
 * is never cut off on a small one and returns once there is room again.
 */

import { warnIfDebug } from '../util/debug.js';

export interface PanelPosition {
  /** Left offset in pixels from the viewport edge. */
  x: number;
  /** Top offset in pixels from the viewport edge. */
  y: number;
}

const KEYBOARD_STEP = 20;
const EDGE_MARGIN = 8;

/**
 * Viewports on which widget.css shows the panel as a full-screen sheet.
 * Keep in sync with the media query there; the sheet is never dragged.
 */
export const SHEET_QUERY = '(max-width: 520px), (max-height: 520px)';

export const isSheet = (): boolean =>
  typeof matchMedia === 'function' && matchMedia(SHEET_QUERY).matches;

export interface DraggableOptions {
  root: HTMLElement;
  handle: HTMLElement;
  storageKey: string;
  /** Called with null when the user resets, otherwise with the new position. */
  onChange?: (pos: PanelPosition | null) => void;
}

export interface DraggableHandle {
  /** Re-apply the saved position, clamped into the viewport. */
  restore(): void;
  /** Remove listeners. */
  destroy(): void;
  /**
   * Forget the position and clear the saved one; with `keep`, leave the
   * saved one alone (another tab changed the settings, PLAT-11).
   */
  reset(keep?: boolean): void;
}

export function loadPanelPosition(storageKey: string): PanelPosition | null {
  try {
    const raw = localStorage.getItem(positionKey(storageKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PanelPosition>;
    if (typeof parsed.x !== 'number' || typeof parsed.y !== 'number') return null;
    return { x: parsed.x, y: parsed.y };
  } catch (err) {
    warnIfDebug('loadPanelPosition failed', err);
    return null;
  }
}

export function savePanelPosition(storageKey: string, pos: PanelPosition | null): void {
  try {
    if (pos === null) localStorage.removeItem(positionKey(storageKey));
    else localStorage.setItem(positionKey(storageKey), JSON.stringify(pos));
  } catch (err) {
    warnIfDebug('savePanelPosition failed', err);
  }
}

function positionKey(storageKey: string): string {
  return `${storageKey}-pos`;
}

export function makeDraggable(opts: DraggableOptions): DraggableHandle {
  const { root, handle, storageKey, onChange } = opts;

  // The preferred position: saved by the user, shown clamped by fit().
  let current: PanelPosition | null = loadPanelPosition(storageKey);
  let frame = 0;

  function fit(): void {
    frame = 0;
    applyPosition(root, current && clampToViewport(current, root));
  }
  fit();

  // One controller owns every listener this handle registers, so destroy() is
  // a single abort() instead of a remove-per-listener checklist that can drift.
  const ac = new AbortController();
  const { signal } = ac;

  // Re-fit at most once per frame when the viewport (resize also fires on
  // rotation) or the panel changes size: its stylesheet arriving after the
  // core, the XL switch, a collapsed section, a longer translation.
  const schedule = (): void => {
    frame ||= requestAnimationFrame(fit);
  };
  window.addEventListener('resize', schedule, { signal });
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  observer?.observe(root);

  // --- Pointer drag --------------------------------------------------------
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let startLeft = 0;
  let startTop = 0;
  let pointerId = -1;

  function onPointerDown(ev: PointerEvent): void {
    // Only primary button / primary touch, and never the full-screen sheet.
    if ((ev.button !== 0 && ev.pointerType === 'mouse') || isSheet()) return;
    // Don't steal clicks from interactive controls within the handle.
    const target = ev.target as Element | null;
    if (
      target &&
      target.closest('button, a, input, select, [role="button"]') &&
      target !== handle
    ) {
      return;
    }
    const rect = root.getBoundingClientRect();
    dragging = true;
    pointerId = ev.pointerId;
    startX = ev.clientX;
    startY = ev.clientY;
    startLeft = rect.left;
    startTop = rect.top;
    handle.setPointerCapture(pointerId);
    handle.classList.add('is-dragging');
    ev.preventDefault();
  }

  function onPointerMove(ev: PointerEvent): void {
    if (!dragging || ev.pointerId !== pointerId) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    const next = clampToViewport({ x: startLeft + dx, y: startTop + dy }, root);
    current = next;
    applyPosition(root, next);
  }

  function onPointerUp(ev: PointerEvent): void {
    if (!dragging || ev.pointerId !== pointerId) return;
    dragging = false;
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
    handle.classList.remove('is-dragging');
    pointerId = -1;
    if (current) {
      savePanelPosition(storageKey, current);
      onChange?.(current);
    }
  }

  handle.addEventListener('pointerdown', onPointerDown, { signal });
  handle.addEventListener('pointermove', onPointerMove, { signal });
  handle.addEventListener('pointerup', onPointerUp, { signal });
  handle.addEventListener('pointercancel', onPointerUp, { signal });

  // --- Keyboard fallback ---------------------------------------------------
  function onKey(ev: KeyboardEvent): void {
    if (!ev.ctrlKey || !ev.shiftKey || isSheet()) return;
    const rect = root.getBoundingClientRect();
    let { left, top } = rect;
    let moved = false;
    switch (ev.key) {
      case 'ArrowLeft':
        left -= KEYBOARD_STEP;
        moved = true;
        break;
      case 'ArrowRight':
        left += KEYBOARD_STEP;
        moved = true;
        break;
      case 'ArrowUp':
        top -= KEYBOARD_STEP;
        moved = true;
        break;
      case 'ArrowDown':
        top += KEYBOARD_STEP;
        moved = true;
        break;
    }
    if (!moved) return;
    ev.preventDefault();
    const next = clampToViewport({ x: left, y: top }, root);
    current = next;
    applyPosition(root, next);
    savePanelPosition(storageKey, next);
    onChange?.(next);
  }
  root.addEventListener('keydown', onKey, { signal });

  return {
    restore: fit,
    reset: (keep) => {
      current = null;
      if (!keep) savePanelPosition(storageKey, null);
      clearPosition(root);
      onChange?.(null);
    },
    destroy: () => {
      ac.abort();
      observer?.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}

function applyPosition(root: HTMLElement, pos: PanelPosition | null): void {
  if (!pos) {
    clearPosition(root);
    return;
  }
  root.style.left = `${pos.x}px`;
  root.style.top = `${pos.y}px`;
  root.style.right = 'auto';
  root.style.bottom = 'auto';
  root.setAttribute('data-aw-moved', '1');
}

function clearPosition(root: HTMLElement): void {
  root.style.left = '';
  root.style.top = '';
  root.style.right = '';
  root.style.bottom = '';
  root.removeAttribute('data-aw-moved');
}

function clampToViewport(pos: PanelPosition, root: HTMLElement): PanelPosition {
  const rect = root.getBoundingClientRect();
  const maxX = window.innerWidth - rect.width - EDGE_MARGIN;
  const maxY = window.innerHeight - rect.height - EDGE_MARGIN;
  return {
    x: Math.max(EDGE_MARGIN, Math.min(pos.x, Math.max(EDGE_MARGIN, maxX))),
    y: Math.max(EDGE_MARGIN, Math.min(pos.y, Math.max(EDGE_MARGIN, maxY))),
  };
}
