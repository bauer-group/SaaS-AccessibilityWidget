/**
 * Locale packs (ARCH-09) in real engines: the built core embeds de and en
 * and fetches every other locale from dist/i18n/<code>.json next to its own
 * URL, checked against the sha384 digest the build baked into it.
 */
import { describe, expect, it, onTestFinished } from 'vitest';
import { commands } from 'vitest/browser';
import { mountWidget, type Host } from './helpers.js';

/** The `error` events of the host page. */
function errors(host: Host): { phase: string; url: string }[] {
  const seen: { phase: string; url: string }[] = [];
  host.doc.addEventListener('accessibility-widget:error', (e) =>
    seen.push((e as CustomEvent<{ phase: string; url: string }>).detail),
  );
  return seen;
}

/**
 * The URLs the host page fetches from now on, recorded on the way to the
 * real fetch(). (Resource timing did not list the pack requests in WebKit
 * on Linux.)
 */
function fetches(host: Host): string[] {
  const urls: string[] = [];
  const real = host.win.fetch.bind(host.win);
  host.win.fetch = (input, init) => {
    urls.push(String(input));
    return real(input, init);
  };
  return urls;
}

async function route(mode: 'tamper' | 'offline' | 'slow'): Promise<void> {
  await commands.routePacks(mode);
  onTestFinished(() => commands.routePacks(null));
}

const title = (panel: HTMLElement): string | null | undefined =>
  panel.querySelector('#aw-panel-title')?.textContent;

describe('locale packs (ARCH-09)', () => {
  it('opens in a locale from a pack, fetched next to the core', async () => {
    const host = await mountWidget({ config: { locale: 'fr' } });
    const seen = errors(host);
    const urls = fetches(host);
    const panel = await host.openPanel();
    expect(panel.getAttribute('lang')).toBe('fr');
    expect(title(panel)).toBe('Accessibilité');
    expect(urls).toEqual([new URL('/i18n/fr.json', location.origin).href]);
    expect(seen).toEqual([]);
  });

  it('shows a loading state that dims after 0.2 s and moves nothing', async () => {
    await route('slow');
    const host = await mountWidget();
    const panel = await host.openPanel();
    const settings = panel.querySelector<HTMLElement>('.aw-header + div')!;
    const box = (): string => JSON.stringify(panel.getBoundingClientRect());
    const before = box();
    const select = panel.querySelector<HTMLSelectElement>('select.aw-lang')!;
    select.focus();
    await host.locate(select).selectOptions('it');
    expect(settings.getAttribute('aria-busy')).toBe('true');
    // English until the pack is there.
    expect([panel.lang, title(panel)]).toEqual(['en', 'Accessibility']);
    await expect.poll(() => host.liveText()).toBe('Loading…');
    await expect.poll(() => host.win.getComputedStyle(settings).opacity).toBe('0.6');
    expect(box()).toBe(before);

    await expect.poll(() => panel.lang, { timeout: 10_000 }).toBe('it');
    expect(settings.hasAttribute('aria-busy')).toBe(false);
    expect(host.win.getComputedStyle(settings).opacity).toBe('1');
    expect(host.doc.activeElement).toBe(select);
  });

  it('falls back to English, marked as such, for a tampered pack', async () => {
    await route('tamper');
    const host = await mountWidget({ config: { locale: 'ar' } });
    const seen = errors(host);
    const panel = await host.openPanel();
    expect([panel.lang, panel.dir, title(panel)]).toEqual(['en', 'ltr', 'Accessibility']);
    expect(seen).toEqual([
      {
        phase: 'locale-load',
        url: new URL('/i18n/ar.json', location.origin).href,
        source: 'loader',
      },
    ]);
    // The choice stays the visitor's.
    expect(panel.querySelector<HTMLSelectElement>('select.aw-lang')?.value).toBe('ar');
    await expect.poll(() => host.liveText()).toBe('English');
  });

  it('falls back to English offline', async () => {
    await route('offline');
    const host = await mountWidget({ config: { locale: 'ja' } });
    const seen = errors(host);
    const panel = await host.openPanel();
    expect([panel.lang, title(panel)]).toEqual(['en', 'Accessibility']);
    expect(seen.map((e) => e.phase)).toEqual(['locale-load']);
  });

  it('switches to a locale from a pack, then to another and to an embedded one', async () => {
    const host = await mountWidget();
    const urls = fetches(host);
    const panel = await host.openPanel();
    const select = panel.querySelector<HTMLSelectElement>('select.aw-lang')!;
    select.focus();

    await host.locate(select).selectOptions('he');
    await expect.poll(() => panel.lang, { timeout: 10_000 }).toBe('he');
    expect(panel.dir).toBe('rtl');
    expect(title(panel)).toBe('נגישות');
    expect(panel.querySelector('[aria-busy]')).toBeNull();
    await expect.poll(() => host.liveText()).toBe('עברית');

    await host.locate(select).selectOptions('pl');
    await expect.poll(() => panel.lang, { timeout: 10_000 }).toBe('pl');
    expect(panel.dir).toBe('ltr');

    // de is embedded: no request, at once.
    await host.locate(select).selectOptions('de');
    expect([panel.lang, title(panel)]).toEqual(['de', 'Barrierefreiheit']);
    expect(host.doc.activeElement).toBe(select);
    expect(urls.map((url) => url.slice(-7))).toEqual(['he.json', 'pl.json']);
  });

  it('takes no pack URL from an injected currentScript (SEC-02)', async () => {
    // Shadows document.currentScript also while the core runs.
    const evil = 'https://evil.example/accessibility-widget-core.min.js';
    const host = await mountWidget({
      config: { locale: 'nl' },
      body: `<img name="currentScript" alt="" src="${evil}"><main><h1>Host page</h1></main>`,
    });
    const seen = errors(host);
    const urls = fetches(host);
    const panel = await host.openPanel();
    expect(panel.lang).toBe('nl');
    expect(urls).toEqual([new URL('/i18n/nl.json', location.origin).href]);
    expect(seen).toEqual([]);
  });
});
