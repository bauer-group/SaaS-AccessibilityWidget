/**
 * One reset (ARCH-07): reset() and the panel's reset button return the page
 * to its untouched state in place, without a reload. <html> and the host's
 * elements look as on a fresh page (attributes and computed styles), read
 * aloud stops, the reading aids go, FAB and panel return to the configured
 * corner, nothing stays stored, and an open panel shows the defaults.
 */
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { FEATURE_IDS, type WidgetConfig } from '../../src/types/index.js';
import { mountWidget, stubSpeech, type Host } from './helpers.js';

const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const BODY =
  '<main><h1>Host page</h1><p>Host content with <a href="#x">a link</a>.</p>' +
  `<img alt="A picture" width="40" height="30" src="${GIF}"></main>`;
/** Host elements whose computed style a reset must restore. */
const PROBES = ['html', 'body', 'main', 'h1', 'p', 'a', 'img'];

interface Snapshot {
  /** Every attribute of <html>, sorted: their order carries no meaning. */
  root: string[];
  /** Every computed property of each probe. */
  styles: string[][];
  /** <body>'s children but the FAB, the panel and the loader tag. */
  body: string[];
}

function snapshot(host: Host): Snapshot {
  return {
    root: Array.from(host.doc.documentElement.attributes, (a) => `${a.name}=${a.value}`).sort(),
    styles: PROBES.map((selector) => {
      const cs = host.win.getComputedStyle(host.doc.querySelector(selector)!);
      return Array.from(cs, (prop) => `${selector} ${prop}: ${cs.getPropertyValue(prop)}`);
    }),
    body: Array.from(host.doc.body.children)
      .filter((el) => !el.matches('[data-aw-fab],[data-aw-panel],script'))
      .map((el) => el.outerHTML),
  };
}

/** Where the FAB is and how it is placed. */
const fabOf = (host: Host): unknown[] => [
  host.fab.className,
  host.fab.getAttribute('data-aw-fab-pos'),
  host.fab.getBoundingClientRect().toJSON(),
];

/** Every setting on, through the API: features, levels, mode, XL, language, FAB position. */
async function changeEverything(host: Host): Promise<void> {
  const api = host.win.AccessibilityWidget!;
  for (const id of FEATURE_IDS) {
    if (id !== 'tts' && id !== 'structureNav') await api.set(id, true);
  }
  await api.set('fontSizeLevel', 1.4);
  await api.set('lineHeightLevel', 2);
  await api.set('letterSpacingLevel', 0.12);
  await api.set('saturationLevel', 0.5);
  await api.set('contrastMode', 'dark');
  await api.set('oversized', true);
  await api.setLocale('de');
  await api.setPosition({ x: 100, y: 100 });
}

describe('one reset in place (ARCH-07)', () => {
  it('the panel reset button leaves the page as a fresh one and the panel at its defaults', async () => {
    const host = await mountWidget({ body: BODY });
    const fresh = snapshot(host);
    const fab = fabOf(host);
    const speech = stubSpeech(host);
    const panel = await host.openPanel();
    const placed = panel.className;
    (host.win as unknown as { stays?: boolean }).stays = true;

    await changeEverything(host);
    // A corner, a dragged panel and read aloud, from the panel's controls.
    await host.locate(panel.querySelector('[data-v="top-left"]')!).click();
    panel.querySelector<HTMLElement>('[data-aw-action="close"]')!.focus();
    await userEvent.keyboard('{Control>}{Shift>}{ArrowDown}{/Shift}{/Control}');
    expect(panel.getAttribute('data-aw-moved')).toBe('1');
    await host.locate(panel.querySelector('[data-feature="tts"]')!).click();
    expect(speech.spoken.length).toBeGreaterThan(0);
    expect(host.ui.querySelector('.aw-reading-mask')).not.toBeNull();
    expect(snapshot(host)).not.toEqual(fresh);
    const cancels = speech.cancels;

    await host.locate(panel.querySelector('[data-aw-action="reset"]')!).click();

    // Polled: the FAB may move back with a transition.
    await expect.poll(() => snapshot(host)).toEqual(fresh);
    await expect.poll(() => fabOf(host)).toEqual(fab);
    expect(host.ui.querySelector('.aw-reading-mask, .aw-reading-guide')).toBeNull();
    expect(speech.cancels).toBeGreaterThan(cancels);
    expect(host.win.localStorage.getItem(host.storageKey)).toBeNull();
    expect(host.win.localStorage.getItem(`${host.storageKey}-pos`)).toBeNull();
    // In place: the same page, the panel still open, at its defaults.
    expect((host.win as unknown as { stays?: boolean }).stays).toBe(true);
    expect(host.panel()).toBe(panel);
    expect(panel.className).toBe(placed);
    expect(panel.hasAttribute('data-aw-moved')).toBe(false);
    expect(panel.lang).toBe('en');
    expect(panel.querySelectorAll('[role="switch"][aria-checked="true"]')).toHaveLength(0);
    expect(panel.querySelectorAll('[data-profile][aria-pressed="true"]')).toHaveLength(0);
  });

  it('reset() does the same with the panel closed, without a reload', async () => {
    const host = await mountWidget({ body: BODY });
    const fresh = snapshot(host);
    const fab = fabOf(host);
    (host.win as unknown as { stays?: boolean }).stays = true;
    await changeEverything(host);
    expect(fabOf(host)[1]).toBe('custom');
    expect(snapshot(host)).not.toEqual(fresh);

    await host.win.AccessibilityWidget!.reset();

    // Polled: the FAB may move back with a transition.
    await expect.poll(() => snapshot(host)).toEqual(fresh);
    await expect.poll(() => fabOf(host)).toEqual(fab);
    expect(host.ui.querySelector('.aw-reading-mask, .aw-reading-guide')).toBeNull();
    expect(host.win.localStorage.getItem(host.storageKey)).toBeNull();
    expect((host.win as unknown as { stays?: boolean }).stays).toBe(true);
  });

  it('names the FAB in the language in force, and in the configured one again', async () => {
    // A returning visitor who chose French: a fresh page names the FAB in
    // English (<html lang="en">), a reset must too, as the panel then shows.
    const name = (host: Host): unknown[] => [host.fab.lang, host.fab.getAttribute('aria-label')];
    const host = await mountWidget({ body: BODY, state: { locale: 'fr' } });
    expect(name(host)).toEqual(['fr', 'Réglages d’accessibilité']);
    const api = host.win.AccessibilityWidget!;

    await api.reset();

    expect(name(host)).toEqual(['en', 'Accessibility settings']);
    expect((await host.openPanel()).lang).toBe('en');
    // And the language chosen next.
    await api.setLocale('de');
    expect(name(host)).toEqual(['de', 'Einstellungen zur Barrierefreiheit']);
  });

  it('confirms a reset that switches the panel to a language still to load (WCAG 4.1.3)', async () => {
    // Configured French, a visitor's German: the reset loads the fr pack.
    // The language's name, said once the pack arrived, came after the
    // confirmation or replaced it while it still waited to be written.
    const host = await mountWidget({
      body: BODY,
      config: { locale: 'fr' },
      state: { locale: 'de' },
    });
    const panel = await host.openPanel();
    expect(panel.lang).toBe('de');

    await host.locate(panel.querySelector('[data-aw-action="reset"]')!).click();

    // Polled long: the pack loads first.
    await expect.poll(() => panel.lang, { timeout: 10_000 }).toBe('fr');
    // Said last, in the language the panel now shows.
    await expect.poll(() => host.liveText()).toBe('Réglages réinitialisés.');
  });

  it("brings the host's initialFeatures back, as a fresh page shows them", async () => {
    const config: WidgetConfig = { initialFeatures: { focusOutline: true, grayscale: true } };
    const host = await mountWidget({ body: BODY, config });
    const fresh = snapshot(host);
    expect(fresh.root).toContain('data-aw-grayscale=1');
    const api = host.win.AccessibilityWidget!;
    await api.set('grayscale', false);
    await api.set('bigCursor', true);
    expect(snapshot(host)).not.toEqual(fresh);

    await api.reset();

    await expect.poll(() => snapshot(host)).toEqual(fresh);
    expect(host.win.localStorage.getItem(host.storageKey)).toBeNull();
  });
});
