import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readingGuideApply } from '../src/features/reading-guide.js';
import { readingMaskApply } from '../src/features/reading-mask.js';
import { ui as setUi } from '../src/ui.js';
import { makeUi, widgetUi } from './ui.js';

/** The widget's shadow root (PLAT-04), else the document: where its UI is looked for. */
const ui = (): Document | ShadowRoot => widgetUi() ?? document;

// Logic only (overlay lifecycle, listener cleanup, one write per frame).
// Real pointer tracking and CSS are covered in
// test/browser/reading-aids.browser.test.ts.

/** Run queued requestAnimationFrame callbacks synchronously. */
function stubRaf(): () => void {
  const queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    id += 1;
    queue.set(id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => queue.delete(handle));
  return () => {
    const due = [...queue.values()];
    queue.clear();
    due.forEach((cb) => cb(0));
  };
}

const mouse = (y: number): void => {
  document.dispatchEvent(new MouseEvent('mousemove', { clientY: y }));
};

/** jsdom has no Touch, so carry `touches` on a plain event. */
const touch = (touches: { clientY: number }[]): void => {
  const e = new Event('touchmove');
  Object.defineProperty(e, 'touches', { value: touches });
  document.dispatchEvent(e);
};

const cases = [
  {
    name: 'reading mask',
    apply: readingMaskApply,
    selector: '.aw-reading-mask',
    position: (el: HTMLElement) => el.style.getPropertyValue('--aw-mask-y'),
    at: (y: number) => `${y}px`,
  },
  {
    name: 'reading guide',
    apply: readingGuideApply,
    selector: '.aw-reading-guide',
    position: (el: HTMLElement) => el.style.top,
    at: (y: number) => `${y - 16}px`,
  },
];

describe.each(cases)('$name', ({ apply, selector, position, at }) => {
  let flush: () => void;
  const overlay = (): HTMLElement | null => ui().querySelector<HTMLElement>(selector);

  beforeEach(() => {
    flush = stubRaf();
    // The overlays live in the widget's shadow root (PLAT-04).
    document.body.replaceChildren();
    setUi(makeUi());
  });

  afterEach(() => {
    apply(false);
    vi.unstubAllGlobals();
  });

  it('adds one aria-hidden overlay, also when switched on twice', () => {
    apply(true);
    apply(true);
    expect(ui().querySelectorAll(selector)).toHaveLength(1);
    expect(overlay()?.getAttribute('aria-hidden')).toBe('true');
  });

  it('coalesces a burst of pointer moves into one write with the latest position', () => {
    apply(true);
    const el = overlay()!;
    mouse(100);
    mouse(140);
    expect(position(el)).toBe('');
    flush();
    expect(position(el)).toBe(at(140));
  });

  it('tracks touch moves and falls back to 0 without a touch point', () => {
    apply(true);
    const el = overlay()!;
    touch([{ clientY: 75 }]);
    flush();
    expect(position(el)).toBe(at(75));
    touch([]);
    flush();
    expect(position(el)).toBe(at(0));
  });

  it('switching off removes the overlay, its listeners and a pending frame', () => {
    apply(true);
    const el = overlay()!;
    mouse(100);
    apply(false);
    flush();
    expect(overlay()).toBeNull();
    expect(position(el)).toBe('');
    mouse(200);
    flush();
    expect(position(el)).toBe('');
  });

  it('switching off when already off is a no-op', () => {
    expect(() => apply(false)).not.toThrow();
    expect(overlay()).toBeNull();
  });
});
