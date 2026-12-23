import { describe, expect, it } from 'vitest';
import { server, userEvent } from 'vitest/browser';
import type { WidgetState } from '../../src/types/index.js';
import { contrast, emulateMedia, mountWidget, type Host } from './helpers.js';

/** The theme's value of a system colour, read through a probe element. */
function system(host: Host, keyword: string): string {
  const probe = host.doc.createElement('span');
  probe.style.color = keyword;
  host.doc.body.appendChild(probe);
  const value = host.win.getComputedStyle(probe).color;
  probe.remove();
  return value;
}

const style = (host: Host, el: Element): CSSStyleDeclaration => host.win.getComputedStyle(el);

/** Hover `el` and wait for its transitions: until then it shows the old colours. */
async function hover(host: Host, el: Element): Promise<void> {
  await host.locate(el).hover();
  await Promise.all(el.getAnimations().map((a) => a.finished));
  expect(el.matches(':hover')).toBe(true);
}

// A11Y-07: Windows contrast themes force every colour to the theme's and drop
// shadows. WebKit only flips the media query (Safari has no forced-colours
// mode), so the rendering is checked in the engines that implement it.
describe.skipIf(server.browser === 'webkit')('panel in forced colours', () => {
  async function open(): Promise<{ host: Host; panel: HTMLElement }> {
    await emulateMedia({ forcedColors: 'active' });
    const host = await mountWidget({
      state: {
        // grayscale + fontSize on; the easierToOperate profile applied.
        features: {
          grayscale: true,
          fontSize: true,
          bigCursor: true,
          focusOutline: true,
          pauseAnimations: true,
        } as WidgetState['features'],
        fontSizeLevel: 1.2,
      },
    });
    expect(host.win.matchMedia('(forced-colors: active)').matches).toBe(true);
    return { host, panel: await host.openPanel() };
  }

  it('keeps the panel edge and focus rings visible', async () => {
    const { host, panel } = await open();
    const canvas = style(host, panel).backgroundColor;
    expect(style(host, panel).borderTopStyle).toBe('solid');
    expect(contrast(style(host, panel).borderTopColor, canvas)).toBeGreaterThanOrEqual(3);

    for (let i = 0; i < 6; i++) {
      await userEvent.keyboard('{Tab}');
      const el = host.active()!;
      const ring = style(host, el.closest('.aw-tool') ?? el);
      expect(ring.outlineStyle, el.className).toBe('solid');
      expect(parseFloat(ring.outlineWidth)).toBeGreaterThanOrEqual(3);
      expect(contrast(ring.outlineColor, canvas), el.className).toBeGreaterThanOrEqual(3);
    }
  });

  it('draws ring and edge of a stepper button on an on tile in HighlightText', async () => {
    // Regression: the CanvasText ring sat on the tile's Highlight fill
    // (1.39:1 in a Windows theme), and the buttons kept their authored
    // light border. HighlightText is the theme's own pair with Highlight.
    // No "Focus outline" feature here: its ring is two-coloured anyway.
    await emulateMedia({ forcedColors: 'active' });
    const host = await mountWidget({
      state: { features: { fontSize: true } as WidgetState['features'], fontSizeLevel: 1.2 },
    });
    const panel = await host.openPanel();
    const tile = panel.querySelector('[data-feature="fontSize"]')!;
    const [down, up] = tile.querySelectorAll<HTMLElement>('.aw-btn');
    down!.focus();
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(up);
    expect(style(host, tile).backgroundColor).toBe(system(host, 'Highlight'));
    const highlightText = system(host, 'HighlightText');
    expect(style(host, up!).outlineColor).toBe(highlightText);
    expect(style(host, up!).borderTopColor).toBe(highlightText);
  });

  it('shows on and pressed states in Highlight, with their content readable', async () => {
    const { host, panel } = await open();
    const highlight = system(host, 'Highlight');
    const highlightText = system(host, 'HighlightText');

    const on = panel.querySelector('[data-feature="grayscale"]')!;
    const off = panel.querySelector('[data-feature="invertColors"]')!;
    const easierToOperate = panel.querySelector('[data-profile="easierToOperate"]')!;
    expect(on.classList.contains('is-on')).toBe(true);
    expect(easierToOperate.getAttribute('aria-pressed')).toBe('true');
    for (const el of [on, easierToOperate]) {
      expect(style(host, el).backgroundColor).toBe(highlight);
      expect(style(host, el).color).toBe(highlightText);
    }
    expect(style(host, off).backgroundColor).not.toBe(highlight);

    // Label, badge and icon inside an on tile follow HighlightText.
    for (const part of ['.aw-feat-label', '.aw-feat-badge', '.aw-feat-icon svg']) {
      const cs = style(host, on.querySelector(part)!);
      expect(cs.color, part).toBe(highlightText);
      expect(cs.backgroundColor, part).toMatch(/rgba\(.*, 0\)$/);
    }
    // Icons of an off tile keep contrast with the tile.
    const icon = style(host, off.querySelector('.aw-feat-icon svg')!).color;
    expect(contrast(icon, style(host, off).backgroundColor)).toBeGreaterThanOrEqual(3);
  });

  it('keeps a hovered on tile in Highlight', async () => {
    // Regression: button.aw-feat:hover (0,2,1) outranked the on rule
    // (0,2,0), so the tile, out of forcing, painted its light hover colour
    // behind HighlightText.
    const { host, panel } = await open();
    const on = panel.querySelector('[data-feature="grayscale"]')!;
    await hover(host, on);
    expect(style(host, on).backgroundColor).toBe(system(host, 'Highlight'));
    expect(style(host, on).borderTopColor).toBe(system(host, 'Highlight'));
  });

  it('keeps the stage dots visible', async () => {
    const { host, panel } = await open();
    const fontSize = panel.querySelector('[data-feature="fontSize"]')!;
    const filled = style(host, fontSize.querySelector('.aw-stage-dot.is-filled')!);
    expect(filled.backgroundColor).toBe(system(host, 'HighlightText'));
    expect(filled.opacity).toBe('1');

    const lineHeight = panel.querySelector('[data-feature="lineHeight"]')!;
    const empty = style(host, lineHeight.querySelector('.aw-stage-dot')!);
    expect(empty.backgroundColor).toBe(system(host, 'ButtonText'));
    expect(Number(empty.opacity)).toBeLessThan(1);
  });

  it('outlines a tooltip so it stands out from the tiles', async () => {
    const { host, panel } = await open();
    const tile = panel.querySelector<HTMLElement>('[data-feature="contrast"]')!;
    tile.querySelector<HTMLElement>('[aria-checked="true"]')!.focus();
    const tip = style(host, tile.closest('.aw-feat-wrap')!.querySelector('.aw-feat-tooltip')!);
    expect(tip.display).toBe('block');
    expect(tip.borderTopStyle).toBe('solid');
    expect(contrast(tip.borderTopColor, tip.backgroundColor)).toBeGreaterThanOrEqual(3);
  });
});

describe('a hovered on tile', () => {
  for (const [colorScheme, fill] of [
    ['light', 'rgb(238, 245, 255)'],
    ['dark', 'rgb(15, 45, 76)'],
  ] as const) {
    it(`keeps its on fill, as a focused one does (${colorScheme})`, async () => {
      // Regression: the hover colour of an off tile hid the state while the
      // pointer was on it.
      await emulateMedia({ colorScheme });
      const host = await mountWidget({
        state: { features: { grayscale: true } as WidgetState['features'] },
      });
      const panel = await host.openPanel();
      const on = panel.querySelector('[data-feature="grayscale"]')!;
      await hover(host, on);
      expect(style(host, on).backgroundColor).toBe(fill);
    });
  }
});
