import { isLocale, type Locale } from '../types/locale.js';

/**
 * UI language of the widget (PLAT-09). One rule for loader and core, so the
 * FAB label and the panel speak the same language: the configured locale if
 * the widget supports it; for `'auto'` or an unsupported value the page's
 * `<html lang>` if supported, else the browser language, else German.
 */
export function resolveLocale(requested: unknown, navLang: string = navigator.language): Locale {
  if (isLocale(requested)) return requested;
  for (const tag of [document.documentElement.lang, navLang]) {
    const code = (tag || '').toLowerCase().split(/[-_]/)[0];
    if (isLocale(code)) return code;
  }
  return 'de';
}
