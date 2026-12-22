import { isLocale, type Locale } from '../types/locale.js';

/**
 * UI language of the widget (PLAT-09). One rule for loader and core, so the
 * FAB label and the panel speak the same language: the configured locale if
 * the widget supports it; for `'auto'` or an unsupported value the page's
 * `<html lang>` if supported, else the browser language, else the configured
 * `fallbackLocale` if supported, else English (V2-02; German before 2.0).
 */
export function resolveLocale(
  requested: unknown,
  fallback: unknown,
  navLang: string = navigator.language,
): Locale {
  const detected = [document.documentElement.lang, navLang].map(
    (tag) => (tag || '').toLowerCase().split(/[-_]/)[0],
  );
  return [requested, ...detected, fallback].find(isLocale) || 'en';
}
