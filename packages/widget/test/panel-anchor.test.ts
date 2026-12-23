import { describe, it, expect, beforeEach, afterEach, vi, type MockInstance } from 'vitest';
import { cornerForPoint, openPanel, type PanelHandle } from '../src/panel/panel.js';
import { resolveConfig } from '../src/config.js';
import type { Position } from '../src/types/index.js';
import { createDefaultState } from '../src/shared/state.js';
import { makeUi } from './ui.js';

/** The widget's shadow root of the running test (PLAT-04), with the FAB in it. */
let ui: ShadowRoot;

describe('cornerForPoint', () => {
  // 1000×800 viewport ⇒ midpoints at x=500, y=400.
  const vw = 1000;
  const vh = 800;

  it('maps each quadrant to its corner', () => {
    expect(cornerForPoint(100, 100, vw, vh)).toBe('top-left');
    expect(cornerForPoint(900, 100, vw, vh)).toBe('top-right');
    expect(cornerForPoint(100, 700, vw, vh)).toBe('bottom-left');
    expect(cornerForPoint(900, 700, vw, vh)).toBe('bottom-right');
  });

  it('resolves exact-center ties to bottom-right (the configured default)', () => {
    // cx === vw/2 and cy === vh/2 are NOT "< half", so both fall to the
    // far edge — keeps a centered FAB behaving like the default anchor.
    expect(cornerForPoint(500, 400, vw, vh)).toBe('bottom-right');
  });
});

describe('panel anchor follows a moved FAB', () => {
  let handle: PanelHandle | null = null;

  function installFab(rect: { left: number; top: number }, custom = true): HTMLButtonElement {
    const fab = document.createElement('button');
    fab.setAttribute('data-aw-fab', '1');
    if (custom) fab.setAttribute('data-aw-fab-pos', 'custom');
    const size = 48;
    fab.getBoundingClientRect = () =>
      ({
        left: rect.left,
        top: rect.top,
        right: rect.left + size,
        bottom: rect.top + size,
        width: size,
        height: size,
        x: rect.left,
        y: rect.top,
        toJSON: () => ({}),
      }) as DOMRect;
    ui.appendChild(fab);
    return fab;
  }

  function open(position: Position): PanelHandle {
    const config = resolveConfig({ position }, 'en');
    handle = openPanel({
      ui,
      config,
      locale: 'en',
      state: createDefaultState(),
      dispatch: () => {},
    });
    return handle;
  }

  beforeEach(() => {
    document.body.replaceChildren();
    ui = makeUi();
    Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
  });

  afterEach(() => {
    handle?.destroy();
    handle = null;
    document.body.replaceChildren();
  });

  it('reproduces the bug fix: FAB dragged bottom-left ⇒ panel anchors bottom-left, not the configured bottom-right', () => {
    installFab({ left: 10, top: 720 }); // center ≈ (34, 744) → bottom-left
    const { root } = open('bottom-right');
    expect(root.className).toContain('aw-panel--bottom-left');
    expect(root.className).not.toContain('aw-panel--bottom-right');
  });

  it('follows the FAB into the top-right quadrant', () => {
    installFab({ left: 930, top: 20 }); // center ≈ (954, 44) → top-right
    const { root } = open('bottom-left');
    expect(root.className).toContain('aw-panel--top-right');
  });

  it('uses the configured corner when the FAB has no custom position', () => {
    installFab({ left: 10, top: 720 }, /* custom */ false);
    const { root } = open('bottom-right');
    expect(root.className).toContain('aw-panel--bottom-right');
  });

  it('uses the configured corner when no FAB is present', () => {
    const { root } = open('top-left');
    expect(root.className).toContain('aw-panel--top-left');
  });
});

// PLAT-13: widget.css tethers an .aw-anchored panel to the FAB.
describe('panel anchoring to the FAB', () => {
  let handle: PanelHandle | null = null;
  let supports: MockInstance<typeof CSS.supports>;

  function open(fab: 'rendered' | 'hidden' | 'none'): HTMLElement {
    if (fab !== 'none') {
      const el = document.createElement('button');
      el.setAttribute('data-aw-fab', '1');
      if (fab === 'rendered') el.getClientRects = () => [new DOMRect(0, 0, 48, 48)] as never;
      ui.appendChild(el);
    }
    handle = openPanel({
      ui,
      config: resolveConfig({}, 'en'),
      locale: 'en',
      state: createDefaultState(),
      // A corner button's action, as the core carries it out for the panel.
      dispatch: (action) => {
        if (action.type === 'position' && typeof action.to === 'string') handle!.place(action.to);
      },
    });
    return handle.root;
  }

  beforeEach(() => {
    document.body.replaceChildren();
    ui = makeUi();
    supports = vi.spyOn(CSS, 'supports');
  });

  afterEach(() => {
    handle?.destroy();
    handle = null;
    supports.mockRestore();
  });

  it('is anchored to a rendered FAB where position-area works', () => {
    supports.mockReturnValue(true);
    const root = open('rendered');
    expect(supports).toHaveBeenCalledWith('position-area', 'top');
    expect(root.className).toBe('aw-panel aw-panel--bottom-right aw-anchored');
  });

  it('keeps the corner insets without anchor positioning', () => {
    supports.mockReturnValue(false);
    expect(open('rendered').classList.contains('aw-anchored')).toBe(false);
  });

  it('keeps the corner insets without a FAB or with a hidden one', () => {
    supports.mockReturnValue(true);
    expect(open('hidden').classList.contains('aw-anchored')).toBe(false);
    handle?.destroy();
    document.body.replaceChildren();
    ui = makeUi();
    expect(open('none').classList.contains('aw-anchored')).toBe(false);
  });

  it('keeps anchoring when a corner button moves FAB and panel', () => {
    supports.mockReturnValue(true);
    const root = open('rendered');
    root
      .querySelector<HTMLButtonElement>('[data-aw-action="position"][data-v="top-left"]')!
      .click();
    expect(root.className).toBe('aw-panel aw-panel--top-left aw-anchored');
  });
});
