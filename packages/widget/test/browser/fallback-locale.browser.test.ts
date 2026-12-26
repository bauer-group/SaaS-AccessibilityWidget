/**
 * Fallback language (V2-02) in real engines: on a page whose language the
 * widget does not support, visited with a browser language it does not
 * support either, the built loader names the FAB and the built core opens
 * the panel in English, or in the configured `fallbackLocale` (German in
 * 1.x).
 */
import { describe, expect, it } from 'vitest';
import { mountWidget } from './helpers.js';

/**
 * The browser language of the host page, set before the loader runs: the
 * test browsers run with en-US (vitest.config.ts), which the widget supports.
 */
const browserLanguage = (tag: string): string =>
  `<script>Object.defineProperty(navigator,'language',{get:function(){return '${tag}'}})</script>`;

describe('fallback language (V2-02)', () => {
  it.each([
    ['English by default', {}, 'en', 'Accessibility settings', 'Accessibility'],
    [
      'German if configured',
      { fallbackLocale: 'de' },
      'de',
      'Einstellungen zur Barrierefreiheit',
      'Barrierefreiheit',
    ],
    [
      'a pack locale if configured',
      { fallbackLocale: 'fr' },
      'fr',
      'Réglages d’accessibilité',
      'Accessibilité',
    ],
  ] as const)(
    'shows %s for an unsupported page and browser language',
    async (_, config, lang, name, heading) => {
      const host = await mountWidget({ config, lang: 'is', head: browserLanguage('ka-GE') });
      expect(host.win.navigator.language).toBe('ka-GE');
      expect([host.fab.lang, host.fab.getAttribute('aria-label')]).toEqual([lang, name]);
      const panel = await host.openPanel();
      expect([panel.lang, panel.querySelector('#aw-panel-title')?.textContent]).toEqual([
        lang,
        heading,
      ]);
    },
  );
});
