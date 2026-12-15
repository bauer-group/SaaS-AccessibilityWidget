import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget, nextFrame, type Host } from './helpers.js';
import type { WidgetState } from '../../src/types/index.js';

/** Host CSS deliberately using every pattern the old typography rule broke. */
const HEAD =
  '<style>body{margin:0;font:16px/1.25 Georgia,serif}' +
  '.small{font-size:12px}.box{display:inline-block;line-height:1}' +
  'li,a,span{font-size:1.25em}' +
  '#bar{position:fixed;top:0;left:0;width:200px;height:30px;background:#036}</style>';

const BODY =
  '<header id="bar">Fixed host header</header>' +
  '<main style="padding-top:40px"><p id="para">A host paragraph.</p>' +
  '<ul><li id="li">Item <a id="link" href="#x">link <span id="deep" class="box">deep</span></a></li></ul>' +
  '<span id="small" class="small box">Small print</span>' +
  '<div style="height:3000px"></div></main>';

const SCALED: Partial<WidgetState> = {
  features: { fontSize: true } as WidgetState['features'],
  fontSizeLevel: 1.4,
  lineHeightLevel: 1.5,
  letterSpacingLevel: 0,
  contrastMode: 'off',
};

const PROPS = [
  'font-size',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'font-family',
  'margin-bottom',
  'filter',
  'cursor',
  'zoom',
  'animation-duration',
] as const;

/** Computed styles of <html>, <body> and every host element, for diffing. */
function snapshot(host: Host): string[] {
  const els = [
    host.doc.documentElement,
    host.doc.body,
    ...host.doc.querySelectorAll('main, main *, #bar'),
  ];
  return els.map((el) => {
    const cs = host.win.getComputedStyle(el);
    return `${el.id || el.tagName}: ` + PROPS.map((p) => cs.getPropertyValue(p)).join(' | ');
  });
}

const rect = (host: Host, id: string): DOMRect =>
  host.doc.getElementById(id)!.getBoundingClientRect();

describe('host page with every feature off (PLAT-02)', () => {
  it('stays identical in computed styles after a feature is toggled on and off', async () => {
    const host = await mountWidget({ head: HEAD, body: BODY });
    const before = snapshot(host);
    const panel = await host.openPanel();
    expect(snapshot(host)).toEqual(before);

    for (const id of ['fontSize', 'lineHeight', 'grayscale', 'dyslexiaFont', 'bigCursor']) {
      const tile = panel.querySelector<HTMLElement>(`[data-feature="${id}"]`)!;
      // Cycle multi-step tiles back to off; one click on, one off for switches.
      const clicks = id === 'fontSize' ? 4 : id === 'lineHeight' ? 3 : 2;
      for (let i = 0; i < clicks; i++) await host.locate(tile).click();
    }
    await nextFrame(host.win);
    expect(snapshot(host)).toEqual(before);
    const attrs = Array.from(host.doc.documentElement.attributes).map((a) => a.name);
    expect(attrs.filter((n) => n.startsWith('data-aw-'))).toEqual([]);
  });
});

describe('text size via zoom on <body> (PLAT-02)', () => {
  it('scales nested and host-classed text by exactly the level, once', async () => {
    const plain = await mountWidget({ head: HEAD, body: BODY });
    const base = { deep: rect(plain, 'deep').height, small: rect(plain, 'small').height };
    expect(base.small).toBeCloseTo(12, 1);

    const host = await mountWidget({ head: HEAD, body: BODY, state: SCALED });
    expect(host.doc.documentElement.getAttribute('data-aw-font-scale')).toBe('1.4');
    // li > a > span with 1.25em each: 1.4× the unscaled size, not 1.4³×.
    expect(rect(host, 'deep').height / base.deep).toBeCloseTo(1.4, 2);
    // A host class keeps its own size, scaled visually: 12 px → 16.8 px.
    expect(rect(host, 'small').height).toBeCloseTo(16.8, 1);
  });

  it('keeps fixed host headers fixed', async () => {
    const host = await mountWidget({ head: HEAD, body: BODY, state: SCALED });
    host.win.scrollTo(0, 800);
    await nextFrame(host.win);
    expect(host.win.scrollY).toBeGreaterThan(0);
    expect(rect(host, 'bar').top).toBe(0);
  });

  it('keeps the FAB at 48 px and its position math in viewport pixels', async () => {
    const plain = await mountWidget({ head: HEAD, body: BODY });
    const host = await mountWidget({ head: HEAD, body: BODY, state: SCALED });
    const fab = host.fab.getBoundingClientRect();
    expect(fab.width).toBeCloseTo(48, 1);
    expect(fab.height).toBeCloseTo(48, 1);
    const ref = plain.fab.getBoundingClientRect();
    expect(fab.right).toBeCloseTo(ref.right, 1);
    expect(fab.bottom).toBeCloseTo(ref.bottom, 1);

    host.win.AccessibilityWidget!.setPosition({ x: 100, y: 120 });
    const moved = host.fab.getBoundingClientRect();
    expect(moved.left).toBeCloseTo(100, 1);
    expect(moved.top).toBeCloseTo(120, 1);
  });

  it('opens the panel at the same place and size, and keyboard-moves it in exact steps', async () => {
    const plain = await mountWidget({ head: HEAD, body: BODY });
    const ref = (await plain.openPanel()).getBoundingClientRect();

    const host = await mountWidget({ head: HEAD, body: BODY, state: SCALED });
    const panel = await host.openPanel();
    const r = panel.getBoundingClientRect();
    for (const k of ['left', 'top', 'width', 'height'] as const) {
      expect(r[k], `panel ${k}`).toBeCloseTo(ref[k], 0);
    }
    // Panel text stays at its own 16 px.
    expect(panel.querySelector('.aw-title')!.getBoundingClientRect().height).toBeCloseTo(
      plain.panel()!.querySelector('.aw-title')!.getBoundingClientRect().height,
      0,
    );

    await userEvent.keyboard('{Control>}{Shift>}{ArrowLeft}{/Shift}{/Control}');
    expect(panel.getBoundingClientRect().left).toBeCloseTo(r.left - 20, 0);
  });
});
