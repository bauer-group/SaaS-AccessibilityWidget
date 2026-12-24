/**
 * One action path (ARCH-07) in a real browser: a change made in the panel
 * and the same API call fire the same events with the same details; only
 * `source` tells them apart.
 */
import { describe, expect, it } from 'vitest';
import { mountWidget, type Host } from './helpers.js';

const NAMES = ['stateChange', 'profileApplied', 'localeChanged', 'reset', 'open', 'close'];

interface Recorded {
  /** [name, detail without source], details as JSON. */
  events: unknown[];
  sources: Set<unknown>;
}

/** The widget events `run` causes in `host`. */
async function record(host: Host, run: () => unknown): Promise<Recorded> {
  const out: Recorded = { events: [], sources: new Set() };
  const ac = new AbortController();
  for (const name of NAMES) {
    host.doc.addEventListener(
      `accessibility-widget:${name}`,
      (e) => {
        const { source, ...rest } = (e as CustomEvent<Record<string, unknown>>).detail;
        out.sources.add(source);
        out.events.push([name, JSON.parse(JSON.stringify(rest)) as unknown]);
      },
      { signal: ac.signal },
    );
  }
  await run();
  ac.abort();
  return out;
}

/** The same change made in the panel of one fresh page and by the API on another. */
async function both(
  inPanel: (host: Host, panel: HTMLElement) => Promise<unknown>,
  call: (api: NonNullable<Window['AccessibilityWidget']>) => Promise<unknown> | void,
): Promise<[Recorded, Recorded]> {
  const a = await mountWidget();
  const panelA = await a.openPanel();
  const fromPanel = await record(a, () => inPanel(a, panelA));
  const b = await mountWidget();
  await b.openPanel();
  const fromApi = await record(b, () => call(b.win.AccessibilityWidget!));
  return [fromPanel, fromApi];
}

const click =
  (selector: string) =>
  (host: Host, panel: HTMLElement): Promise<void> =>
    host.locate(panel.querySelector(selector)!).click();

describe('the same events from the panel and the API (ARCH-07)', () => {
  it.each([
    ['a switch', click('[data-feature="grayscale"]'), (api) => api.set('grayscale', true)],
    [
      'a stepper button',
      click('[data-feature="lineHeight"] [data-v="1"]'),
      (api) => api.set('lineHeightLevel', 1.8),
    ],
    [
      'a profile',
      click('[data-profile="easierToOperate"]'),
      (api) => api.applyProfile('easierToOperate'),
    ],
    [
      'the language',
      (host: Host, panel: HTMLElement) =>
        host.locate(panel.querySelector('select.aw-lang')!).selectOptions('fr'),
      (api) => api.setLocale('fr'),
    ],
    [
      'the position reset',
      click('[data-aw-action="position"]:not([data-v])'),
      (api) => api.setPosition(null),
    ],
  ] as [
    string,
    (host: Host, panel: HTMLElement) => Promise<unknown>,
    (api: NonNullable<Window['AccessibilityWidget']>) => Promise<unknown>,
  ][])('%s', async (_, inPanel, call) => {
    const [fromPanel, fromApi] = await both(inPanel, call);
    expect(fromPanel.events.length).toBeGreaterThan(0);
    expect(fromApi.events).toEqual(fromPanel.events);
    expect([...fromPanel.sources]).toEqual(['panel']);
    expect([...fromApi.sources]).toEqual(['api']);
  });

  it('names the loader as the source of its button', async () => {
    const host = await mountWidget();
    const opened = await record(host, () => host.openPanel());
    expect(opened.events.map((e) => (e as [string])[0])).toEqual(['open']);
    expect([...opened.sources]).toEqual(['loader']);
    const closed = await record(host, () => host.locate(host.fab).click());
    expect(closed.events).toEqual([['close', {}]]);
    expect([...closed.sources]).toEqual(['loader']);
  });
});
