import { describe, expect, it } from 'vitest';
import { insideViewport, mountWidget, VIEWPORTS } from './helpers.js';

// A11Y-01, fixed in task panel-layout: at these sizes the panel's top edge
// (and with it the close button) sits above the viewport, and at 320 / 375 px
// width it also overflows horizontally. Identical in Chromium, Firefox and
// WebKit. Remove a size from this list once it passes.
const KNOWN_OVERFLOW = new Set(['320x256', '375x667', '1280x505', '1366x768']);

const box = (r: DOMRect): string =>
  [r.left, r.top, r.right, r.bottom].map((n) => Math.round(n)).join(',');

describe('panel layout across the viewport matrix', () => {
  for (const vp of VIEWPORTS) {
    const size = `${vp.width}x${vp.height}`;
    const check = KNOWN_OVERFLOW.has(size) ? it.fails : it;
    check(`panel fits the viewport (WCAG 1.4.10) at ${size}`, async () => {
      const host = await mountWidget({ viewport: vp });
      const panel = await host.openPanel();
      const rect = panel.getBoundingClientRect();
      expect(insideViewport(host, rect), `panel ${box(rect)} inside ${size}`).toBe(true);

      // Visible = inside the viewport and hit-testable at its centre.
      const close = panel.querySelector<HTMLElement>('[data-aw-action="close"]')!;
      const c = close.getBoundingClientRect();
      expect(insideViewport(host, c), `close button ${box(c)} inside ${size}`).toBe(true);
      const hit = host.doc.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      expect(close.contains(hit), 'close button is not covered').toBe(true);
    });
  }
});
