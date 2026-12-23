/**
 * Style isolation (PLAT-04), in all three engines: FAB, panel and reading
 * aids live in one shadow root. Selectors of the page do not reach them,
 * inherited CSS properties of the page stop at the shadow host, and the
 * host itself adds no box to the page. Custom properties inherit through
 * it (`all` leaves them): the panel defines the ones its colours use. The
 * widget's host effects (data-aw-* on <html>) reach the page and not the
 * widget's own UI.
 */
import { describe, expect, it } from 'vitest';
import type { WidgetState } from '../../src/types/index.js';
import { HOST_TAG, mountWidget } from './helpers.js';

/** A page whose CSS would wreck the widget if it reached it. */
const HOSTILE =
  '<style>' +
  '*{box-sizing:content-box!important;letter-spacing:.3em!important;' +
  'text-transform:uppercase!important;cursor:wait!important;font-family:serif!important}' +
  'html{font-size:10px}body{color:red;text-align:right;visibility:hidden}main{visibility:visible}' +
  'button{all:unset!important;background:red!important;border:5px solid red!important}' +
  '.aw-fab,.aw-panel,[data-aw-fab],[data-aw-panel],#aw-panel{display:none!important}' +
  'body>*{display:block!important;margin:40px!important;padding:40px!important;' +
  'outline:3px solid red!important;position:relative!important;transform:translateZ(0)!important}' +
  `${HOST_TAG}::part(fab),${HOST_TAG}::part(panel){display:none!important}` +
  '</style>';

describe('style isolation (PLAT-04)', () => {
  it('keeps the page CSS out of FAB and panel', async () => {
    const host = await mountWidget({ head: HOSTILE });
    const fab = host.win.getComputedStyle(host.fab);
    expect([fab.display, fab.position, fab.width, fab.visibility, fab.cursor]).toEqual([
      'flex',
      'fixed',
      '48px',
      'visible',
      'pointer',
    ]);
    expect(fab.backgroundColor).toBe('rgb(0, 88, 163)');
    // In its corner of the viewport: no transform of the page moved it.
    const r = host.fab.getBoundingClientRect();
    expect(r.right).toBeCloseTo(host.doc.documentElement.clientWidth - 20, 0);

    // openPanel() waits for widget.css (border-box) despite the page's rule.
    const panel = await host.openPanel();
    const label = host.win.getComputedStyle(panel.querySelector('.aw-feat-label')!);
    expect([label.letterSpacing, label.textTransform]).toEqual(['normal', 'none']);
    expect(label.fontFamily).not.toBe('serif');
    const close = host.win.getComputedStyle(panel.querySelector('.aw-close')!);
    expect(close.backgroundColor).not.toBe('rgb(255, 0, 0)');
    expect(close.cursor).toBe('pointer');
    expect(host.win.getComputedStyle(panel).textAlign).not.toBe('right');
  });

  it("keeps the page's custom properties out of the panel's colours", async () => {
    // A page value for a name the panel read only with a fallback gave a
    // focused profile button text and background in one colour (1:1).
    const own = '#0058a3';
    const host = await mountWidget({
      head: `<style>:root{--aw-hover:${own};--aw-close-hover:${own};--aw-feat-hover:${own}}</style>`,
    });
    const panel = await host.openPanel();
    const states: [string, string][] = [
      ['.aw-close', 'rgb(240, 240, 240)'],
      ['[data-profile]', 'rgb(229, 239, 255)'],
      ['button.aw-feat', 'rgb(234, 241, 249)'],
    ];
    for (const [selector, background] of states) {
      const el = panel.querySelector(selector)!;
      await host.locate(el).hover();
      // Polled: the background has a transition.
      await expect.poll(() => host.win.getComputedStyle(el).backgroundColor).toBe(background);
    }
  });

  it('adds one shadow host without a box to the page and exposes no parts', async () => {
    const host = await mountWidget({ head: HOSTILE });
    const el = host.ui.host;
    expect(host.doc.querySelectorAll(HOST_TAG)).toHaveLength(1);
    expect(host.win.getComputedStyle(el).display).toBe('contents');
    expect(el.getClientRects()).toHaveLength(0);
    // No ::part(): config fields are the theming API (docs/theming.md).
    await host.openPanel();
    expect(host.ui.querySelectorAll('[part]')).toHaveLength(0);
  });

  it('applies host effects to the page, not to the widget UI', async () => {
    const state = {
      features: {
        dyslexiaFont: true,
        highlightLinks: true,
        bigCursor: true,
        focusOutline: true,
      },
    } as unknown as Partial<WidgetState>;
    const host = await mountWidget({
      state,
      config: { statementUrl: '/statement' },
      body: '<main><p id="p">Page text with a <a id="a" href="#x">link</a>.</p></main>',
    });
    const css = (el: Element) => host.win.getComputedStyle(el);
    const page = css(host.doc.getElementById('p')!);
    expect(page.fontFamily).toContain('Atkinson Hyperlegible');
    expect(css(host.doc.getElementById('a')!).backgroundColor).toBe('rgb(255, 253, 231)');
    expect(page.cursor).toMatch(/^url\(/);

    const panel = await host.openPanel();
    expect(css(panel.querySelector('.aw-feat-label')!).fontFamily).not.toContain('Atkinson');
    expect(css(panel.querySelector('.aw-statement-link')!).backgroundColor).not.toBe(
      'rgb(255, 253, 231)',
    );
    expect(css(host.fab).cursor).toBe('pointer');
    expect(css(panel).cursor).toBe('auto');
    // The panel's own focus ring, not the 4 px one of the focus setting.
    const close = panel.querySelector<HTMLElement>('.aw-close')!;
    close.focus();
    expect(css(close).outlineWidth).toBe('3px');
  });
});
