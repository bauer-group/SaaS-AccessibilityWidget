/**
 * PLAT-06: the panel is a non-modal dialog, a manual popover in the top
 * layer. The page stays usable while it is open, the panel follows the FAB
 * in the focus order, and browsers without the popover API get the fixed
 * panel of before.
 */
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget, type Host } from './helpers.js';

const PAGE =
  '<main><p><button id="act" type="button">Host action</button></p>' +
  '<p><label>Search <input id="field"></label></p>' +
  '<p id="text" style="margin-top:200px">Host text.</p></main>' +
  // A page overlay at the highest z-index, over the panel's area.
  '<div id="overlay" style="position:fixed;top:0;right:0;width:600px;height:300px;' +
  'z-index:2147483647;background:rgba(255,0,0,.2)"></div>';

const isOpen = (host: Host): boolean =>
  host.fab.getAttribute('aria-expanded') === 'true' && host.panel() !== null;

describe('non-modal panel (PLAT-06)', () => {
  it('is a manual popover above any z-index of the page', async () => {
    const host = await mountWidget({ body: PAGE });
    const panel = await host.openPanel();
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.hasAttribute('aria-modal')).toBe(false);
    expect(panel.getAttribute('popover')).toBe('manual');
    expect(panel.matches(':popover-open')).toBe(true);
    // Where the page overlay and the panel overlap, the panel is on top.
    const r = panel.getBoundingClientRect();
    const hit = host.ui.elementFromPoint(r.left + 40, r.top + 40);
    expect(panel.contains(hit), `hit ${hit?.id || hit?.className}`).toBe(true);
  });

  it('stays open while the page is clicked and typed into', async () => {
    const host = await mountWidget({ body: PAGE });
    await host.openPanel();
    const act = host.doc.getElementById('act')!;
    let clicks = 0;
    act.addEventListener('click', () => (clicks += 1));
    await host.locate(act).click();
    expect(clicks).toBe(1);
    expect(isOpen(host)).toBe(true);

    const field = host.doc.getElementById('field') as HTMLInputElement;
    await host.locate(field).fill('abc');
    expect(field.value).toBe('abc');
    expect(isOpen(host)).toBe(true);
  });

  it('Escape on the page closes the panel and leaves focus there (WCAG 2.4.11)', async () => {
    const host = await mountWidget({ body: PAGE });
    await host.openPanel();
    const field = host.doc.getElementById('field')!;
    await host.locate(field).click();
    expect(host.active()).toBe(field);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => host.panel()).toBeNull();
    expect(host.active()).toBe(field);
    expect(host.fab.getAttribute('aria-expanded')).toBe('false');
  });

  it('leaves an Escape that a page control handled to the page', async () => {
    const host = await mountWidget({ body: PAGE });
    await host.openPanel();
    const field = host.doc.getElementById('field')!;
    field.addEventListener('keydown', (e) => e.key === 'Escape' && e.preventDefault());
    await host.locate(field).click();
    await userEvent.keyboard('{Escape}');
    expect(isOpen(host)).toBe(true);
  });

  it('follows the FAB in the focus order and leaves into the page', async () => {
    const host = await mountWidget({ body: PAGE });
    // A page control after the FAB in the document.
    const after = host.doc.createElement('button');
    after.textContent = 'After the widget';
    host.doc.body.append(after);
    const panel = await host.openPanel();
    expect(panel.previousElementSibling).toBe(host.fab);
    const close = panel.querySelector('[data-aw-action="close"]');
    expect(host.active()).toBe(close);

    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.active()).toBe(host.fab);
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(close);

    // From the last control on into the page, and back.
    panel.querySelector<HTMLElement>('.aw-poweredby a')!.focus();
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(after);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(panel.contains(host.active())).toBe(true);
    expect(isOpen(host)).toBe(true);
  });

  // A11Y-01: on viewports of 520 px or less the panel is a full-screen
  // sheet over the whole page, so focus must not move on to the page
  // controls it covers (WCAG 2.4.3, 2.4.11).
  it('is modal as the full-screen sheet: Tab wraps inside it', async () => {
    const host = await mountWidget({ body: PAGE, viewport: { width: 375, height: 667 } });
    const after = host.doc.createElement('button');
    after.textContent = 'After the widget';
    host.doc.body.append(after);
    const panel = await host.openPanel();
    expect(panel.getAttribute('aria-modal')).toBe('true');
    const close = panel.querySelector('[data-aw-action="close"]');
    const last = panel.querySelector('.aw-poweredby a');
    expect(host.active()).toBe(close);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.active()).toBe(last);
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(close);
    // Tab from the reset button: WebKit's Tab skips links, so the sheet
    // moves focus itself, on to the link and around to the close button.
    panel.querySelector<HTMLElement>('[data-aw-action="reset"]')!.focus();
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(last);
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(close);

    // Wider again: a non-modal dialog next to the FAB.
    await host.setViewport({ width: 1280, height: 800 });
    await expect.poll(() => panel.hasAttribute('aria-modal')).toBe(false);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.active()).toBe(host.fab);
  });

  it('keeps Tab inside the sheet through the host links, without the Powered by line', async () => {
    const host = await mountWidget({
      body: PAGE,
      config: { statementUrl: '/statement', signLanguageUrl: '/sign', hidePoweredBy: true },
      viewport: { width: 375, height: 667 },
    });
    const panel = await host.openPanel();
    const close = panel.querySelector('[data-aw-action="close"]');
    const [link, last] = panel.querySelectorAll('.aw-footer-link');
    panel.querySelector<HTMLElement>('[data-aw-action="reset"]')!.focus();
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(link);
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(last);
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(close);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.active()).toBe(last);
  });

  // Without it, "#id" resolves to the test page's URL, not the frame's.
  const SRCDOC_BASE = '<base href="about:srcdoc">';

  it('closes the sheet when a host link leads into the page it covers', async () => {
    const host = await mountWidget({
      head: SRCDOC_BASE,
      body: `${PAGE}<h2 id="contact" style="margin-top: 200vh">Contact</h2>`,
      config: { feedbackUrl: '#contact' },
      viewport: { width: 375, height: 667 },
    });
    const panel = await host.openPanel();
    panel.querySelector<HTMLElement>('.aw-footer-link')!.click();
    expect(host.ui.querySelector('[data-aw-panel]')).toBeNull();
    const target = host.win.document.getElementById('contact')!;
    await expect.poll(() => Math.round(target.getBoundingClientRect().top)).toBeLessThan(667);
  });

  it('keeps the non-modal panel open when a host link leads into the page', async () => {
    const host = await mountWidget({
      head: SRCDOC_BASE,
      body: PAGE,
      config: { feedbackUrl: '#text' },
    });
    const panel = await host.openPanel();
    panel.querySelector<HTMLElement>('.aw-footer-link')!.click();
    expect(host.ui.querySelector('[data-aw-panel]')).toBe(panel);
  });

  it('gives the host links a target height of 24 px, and larger text in XL mode', async () => {
    const host = await mountWidget({
      body: PAGE,
      config: { statementUrl: '/statement', feedbackUrl: '/feedback' },
    });
    const panel = await host.openPanel();
    const link = panel.querySelector<HTMLElement>('.aw-footer-link')!;
    const size = () => parseFloat(host.win.getComputedStyle(link).fontSize);
    expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
    const before = size();
    panel.querySelector<HTMLElement>('[data-aw-action="oversized"]')!.click();
    expect(size()).toBeGreaterThan(before);
  });

  // The sheet's own Tab took only buttons, links and selects: it skipped
  // the Profiles <summary> (WCAG 2.1.1), and once the section was
  // collapsed it tried to focus the profile buttons the engines still lay
  // out but never focus, so focus stuck on the control before them.
  it('reaches the Profiles summary in the sheet and skips what it folds away', async () => {
    const host = await mountWidget({ body: PAGE, viewport: { width: 375, height: 667 } });
    const panel = await host.openPanel();
    const close = panel.querySelector('[data-aw-action="close"]');
    const summary = panel.querySelector<HTMLElement>('summary')!;
    const profile = panel.querySelector('[data-profile]');
    const feature = panel.querySelector('.aw-feat-grid button');
    // Shift+Tab from the first stop wraps around to the last.
    expect(host.active()).toBe(close);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.active()).toBe(panel.querySelector('.aw-poweredby a'));

    panel.querySelector<HTMLElement>('[data-aw-action="oversized"]')!.focus();
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(summary);
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(profile);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.active()).toBe(summary);

    // Collapsed from the keyboard: Tab goes past the profile buttons.
    await userEvent.keyboard('{Enter}');
    expect((summary.parentElement as HTMLDetailsElement).open).toBe(false);
    await userEvent.keyboard('{Tab}');
    expect(host.active()).toBe(feature);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.active()).toBe(summary);
  });

  it('leaves a Tab with Ctrl or Meta to the browser in the sheet', async () => {
    const host = await mountWidget({ body: PAGE, viewport: { width: 375, height: 667 } });
    const panel = await host.openPanel();
    const close = panel.querySelector<HTMLElement>('[data-aw-action="close"]')!;
    /** Whether the sheet took a Tab keydown on the close button with `mods`. */
    const taken = (mods: KeyboardEventInit): boolean => {
      const e = new host.win.KeyboardEvent('keydown', {
        key: 'Tab',
        bubbles: true,
        cancelable: true,
        ...mods,
      });
      close.dispatchEvent(e);
      return e.defaultPrevented;
    };
    for (const mod of ['ctrlKey', 'metaKey'] as const) {
      expect(taken({ [mod]: true }), mod).toBe(false);
      expect(taken({ [mod]: true, shiftKey: true }), `${mod} + Shift`).toBe(false);
    }
    expect(host.active()).toBe(close);
    // A plain Tab the sheet moves itself.
    expect(taken({})).toBe(true);
    expect(host.active()).not.toBe(close);
  });

  it('wraps an Option+Tab around inside the sheet', async () => {
    // Option+Tab is Safari's Tab through links and buttons (with "Press
    // Tab to highlight each item" off, the default). Left to WebKit, it
    // moved focus from the sheet's last stop to a page control it covers.
    const host = await mountWidget({ body: PAGE, viewport: { width: 375, height: 667 } });
    const after = host.doc.createElement('button');
    after.textContent = 'After the widget';
    host.doc.body.append(after);
    const panel = await host.openPanel();
    const close = panel.querySelector('[data-aw-action="close"]');
    const last = panel.querySelector<HTMLElement>('.aw-poweredby a')!;
    last.focus();
    await userEvent.keyboard('{Alt>}{Tab}{/Alt}');
    expect(host.active()).toBe(close);
    await userEvent.keyboard('{Alt>}{Shift>}{Tab}{/Shift}{/Alt}');
    expect(host.active()).toBe(last);
  });

  it('keeps the reading mask on the pointer over the page while open', async () => {
    const host = await mountWidget({ body: PAGE });
    const panel = await host.openPanel();
    await host.locate(panel.querySelector('[data-feature="readingMask"]')!).click();
    const mask = host.ui.querySelector<HTMLElement>('.aw-reading-mask')!;
    const text = host.doc.getElementById('text')!;
    await host.locate(text).hover();
    const r = text.getBoundingClientRect();
    await expect
      .poll(() =>
        Math.abs(parseFloat(mask.style.getPropertyValue('--aw-mask-y')) - (r.top + r.height / 2)),
      )
      .toBeLessThanOrEqual(2);
    expect(isOpen(host)).toBe(true);
  });

  it('is the fixed panel of before where the popover API is missing', async () => {
    const host = await mountWidget({ body: PAGE });
    Reflect.deleteProperty(host.win.HTMLElement.prototype, 'showPopover');
    const panel = await host.openPanel();
    expect(panel.hasAttribute('popover')).toBe(false);
    const cs = host.win.getComputedStyle(panel);
    expect([cs.position, cs.zIndex]).toEqual(['fixed', '2147483647']);
    expect(host.fab.getBoundingClientRect().right).toBe(panel.getBoundingClientRect().right);
    // The document order alone puts it after the FAB in the focus order.
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(host.active()).toBe(host.fab);
    await userEvent.keyboard('{Tab}{Escape}');
    await expect.poll(() => host.panel()).toBeNull();
    expect(host.active()).toBe(host.fab);
  });
});
