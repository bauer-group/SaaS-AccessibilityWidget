/**
 * UI language for `locale: 'auto'` (PLAT-09). One rule for loader and core,
 * so the FAB label and the panel speak the same language: the page's
 * `<html lang>` if the widget supports it, else the browser language, else
 * German. `isSupported` is passed in so the loader can check against its
 * own label table instead of bundling the locale list.
 */
export function detectLocale<L extends string>(
  isSupported: (code: string) => code is L,
  navLang: string = navigator.language,
): L {
  for (const tag of [document.documentElement.lang, navLang]) {
    const code = (tag || '').toLowerCase().split(/[-_]/)[0]!;
    if (isSupported(code)) return code;
  }
  return 'de' as L;
}
