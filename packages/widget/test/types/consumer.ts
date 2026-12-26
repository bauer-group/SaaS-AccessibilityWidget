/**
 * Type-level consumer fixture (DOC-10), compiled by `test:types` (see
 * tsconfig.json here) and never run: what an app writes against the
 * published types. A `@ts-expect-error` line must fail to compile, so a
 * type that turns too loose fails the check too.
 */
import type {
  AccessibilityWidgetApi,
  Locale,
  ProfileId,
  WidgetConfig,
  WidgetEventMap,
  WidgetEventSource,
  WidgetState,
} from '@bauer-group/accessibility-widget';
import { init, type InitOptions } from '@bauer-group/accessibility-widget/esm';

// The config global, typed by importing the package's types.
export const config: WidgetConfig = { locale: 'de', position: 'bottom-left', storageKey: 'shop' };
export const links: WidgetConfig = {
  feedbackUrl: 'mailto:a11y@example.com',
  easyLanguageUrl: '/easy',
  signLanguageUrl: '/sign',
};
window.AccessibilityWidgetConfig = config;

// @ts-expect-error not a corner
window.AccessibilityWidgetConfig = { position: 'middle' };
// @ts-expect-error removed in 2.0
window.AccessibilityWidgetConfig = { respectReducedMotion: true };
// Deprecated and ignored since 2.0 (PLAT-04: the CSS is in the core), still typed.
window.AccessibilityWidgetConfig = { cssPath: '/a11y.css', cssIntegrity: null };

// Removed in 2.0 (deprecated in 1.7): type positions use WidgetState.
// @ts-expect-error no longer exported
import type { DEFAULT_STATE } from '@bauer-group/accessibility-widget';
export type RemovedDefaultState = typeof DEFAULT_STATE;

// The 1.x fallback language; 'auto' is for `locale` only.
window.AccessibilityWidgetConfig = { locale: 'auto', fallbackLocale: 'de' };
// @ts-expect-error not a fallback locale
window.AccessibilityWidgetConfig = { fallbackLocale: 'auto' };

/** Every method of the runtime API, the Phase 2 and 3 additions included. */
export async function useApi(): Promise<WidgetState | null> {
  const aw: AccessibilityWidgetApi | undefined = window.AccessibilityWidget;
  if (!aw) return null;
  await aw.open({ locale: 'auto', statementUrl: '/accessibility', trigger: document.body });
  aw.close();
  await aw.set('fontSize', true);
  await aw.set('contrastMode', 'dark');
  const applied: boolean = await aw.applyProfile('easierToSee');
  const switched: boolean = await aw.setLocale('fr');
  await aw.setPosition({ x: 40, y: 200 });
  await aw.setPosition(null);
  await aw.reset();
  aw.destroy();
  aw.mount();
  const off: () => void = aw.on('stateChange', ({ state }) => {
    const contrast: boolean = state.features.contrast;
    return contrast;
  });
  off();
  aw.on('error', ({ phase, url }) => [phase, url]);
  const version: string = aw.version;

  // @ts-expect-error not a widget event
  aw.on('changed', () => undefined);
  // @ts-expect-error not a locale
  await aw.open({ locale: 'xx' });
  // @ts-expect-error read-only
  aw.version = '2.0.0';
  // @ts-expect-error `reset()` takes no argument
  aw.reset(true);

  return applied && switched && version ? aw.getState() : null;
}

// The events on document, with their detail types.
document.addEventListener('accessibility-widget:profileApplied', (e) => {
  const profile: ProfileId = e.detail.profile;
  const state: WidgetState = e.detail.state;
  return [profile, state];
});
// Profile IDs name what a preset does since 2.0 (FEAT-04).
export const reduced: ProfileId = 'reduceMotion';
// @ts-expect-error a 1.x ID is an alias applyProfile() accepts, no ProfileId
export const seizureSafe: ProfileId = 'seizureSafe';
document.addEventListener('accessibility-widget:localeChanged', (e) => {
  const locale: Locale = e.detail.locale;
  return locale;
});
document.addEventListener('accessibility-widget:open', (e) => e.detail.trigger?.focus());
// ARCH-07: every event says who caused it.
document.addEventListener('accessibility-widget:reset', (e) => {
  const source: WidgetEventSource = e.detail.source;
  // @ts-expect-error not a source
  const other: 'host' = e.detail.source;
  return [source, other];
});
document.addEventListener('accessibility-widget:error', (e) => {
  const detail: WidgetEventMap['error'] = e.detail;
  const phase: 'core-load' | 'trusted-types' | 'locale-load' = detail.phase;
  // @ts-expect-error no stylesheet loads since 2.0 (PLAT-04), so no css-load phase
  const css: 'css-load' = detail.phase;
  return [phase, css];
});
document.addEventListener('accessibility-widget:error', (e) => {
  // @ts-expect-error `url` is a string
  const url: number = e.detail.url;
  return url;
});

// The ESM entry for bundlers: init() with the config and the loader options.
const options: InitOptions = { src: '/assets/accessibility-widget-loader.min.js', nonce: 'n0nce' };
export const started: Promise<AccessibilityWidgetApi | undefined> = init(config, options);
export const withDefaults = init().then((aw) => aw?.open());
// @ts-expect-error not a config field
void init({ colour: 'red' });
// @ts-expect-error the loader URL is a string
void init({}, { src: new URL('https://example.com/loader.js') });
