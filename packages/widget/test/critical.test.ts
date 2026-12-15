import { describe, it, expect } from 'vitest';
import { buildCriticalCss } from '../src/styles/critical.js';

const OPTS = {
  primaryColor: '#0058a3',
  hideOnPrint: true,
  offsetX: 24,
  offsetY: 24,
  zIndex: 2147483000,
};

describe('buildCriticalCss', () => {
  // PLAT-02: no rule may apply without an active-feature attribute.
  it('keys every host rule on an active-feature attribute', () => {
    const css = buildCriticalCss(OPTS);
    expect(css).not.toContain('data-aw-instant');
    const hostRules = css.split('}').filter((rule) => rule.startsWith('html'));
    expect(hostRules.length).toBeGreaterThan(0);
    for (const rule of hostRules) expect(rule).toMatch(/^html\[data-aw-[a-z-]+/);
  });

  it('scales host text once via zoom on <body>, never via a nested font-size', () => {
    const css = buildCriticalCss(OPTS);
    expect(css).toContain('html[data-aw-font-scale] body{zoom:var(--aw-font-scale)}');
    expect(css).not.toContain('font-size');
  });

  // The visionImpaired profile (fontSizeLevel 1.4) once exploded the panel
  // layout. The widget's own UI counter-zooms back to 100 %.
  it('keeps the panel, FAB and overlays at 100 % while the host is zoomed', () => {
    const css = buildCriticalCss(OPTS);
    const rule = css.split('}').find((r) => r.includes('zoom:calc(1/var(--aw-font-scale))'));
    for (const ui of [
      '.aw-fab',
      '[data-aw-panel]',
      '.aw-reading-mask',
      '.aw-reading-guide',
      '#aw-struct-nav',
    ]) {
      expect(rule).toContain(ui);
    }
  });

  it('applies spacing with zero specificity and outside the widget panel', () => {
    const css = buildCriticalCss(OPTS);
    expect(css).toMatch(
      /html\[data-aw-line-height\] :where\(:is\([^)]*\):not\(\[data-aw-panel\] \*\)\)\{line-height:var\(--aw-line-height\)!important\}/,
    );
    expect(css).toContain('{letter-spacing:var(--aw-letter-spacing)!important}');
  });

  it('adds word and paragraph spacing for the textSpacing preset', () => {
    const css = buildCriticalCss(OPTS);
    expect(css).toMatch(
      /html\[data-aw-text-spacing\] :where\([^{]*\{word-spacing:\.16em!important\}/,
    );
    expect(css).toContain(
      'html[data-aw-text-spacing] :where(p:not([data-aw-panel] *)){margin-block-end:2em!important}',
    );
  });
});
