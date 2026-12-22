import type { Locale } from '../types/index.js';
import { resolveConfig } from '../config.js';
import { dispatchWidgetEvent } from '../util/events.js';
import { warnIfDebug } from '../util/debug.js';
import { readGlobalConfig } from '../util/global-config.js';
import { en, translations, type Translation } from './index.js';

/**
 * The URL of the core script, read while the core runs for the first time
 * (only then is currentScript set), as the loader reads its own (SEC-02):
 * through the Document.prototype getter, as an injected
 * <img name="currentScript"> shadows document.currentScript, and only from
 * a real <script> with the core's file name. '' for a core bundled into
 * another script: corePath then names the directory.
 */
const desc =
  typeof document < 'u' && Object.getOwnPropertyDescriptor(Document.prototype, 'currentScript');
const me: unknown = desc && desc.get && desc.get.call(document);
const coreUrl =
  me instanceof HTMLScriptElement && /\/accessibility-widget-core(\.min)?\.js([?#]|$)/.test(me.src)
    ? me.src
    : '';

/** Packs in flight, so that a locale is requested once at a time. */
const pending: Partial<Record<Locale, Promise<Translation>>> = {};

/**
 * The translation of `locale` (ARCH-09): de, en and every pack loaded
 * before from memory; any other locale's pack is fetched once from
 * `i18n/<code>.json` next to the core script. The pack is JSON, not a
 * script: no Trusted Types sink and no script-src, only connect-src. The
 * build bakes its sha384 digest into the core, and the browser rejects a
 * pack that does not match. A failed fetch, a mismatch or a broken pack
 * leaves English for the rest of the page's life: the promise resolves with
 * it, and the `error` event (phase `locale-load`) reports the failure.
 */
export function loadLocale(locale: Locale): Promise<Translation> {
  const ready = translations[locale];
  if (ready) return Promise.resolve(ready);
  // Settled, the result is in `translations`.
  return (pending[locale] ||= fetchPack(locale).finally(() => delete pending[locale]));
}

async function fetchPack(locale: Locale): Promise<Translation> {
  let url = '';
  // A request that hangs ends after 10 s, so a panel never waits for good.
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 10_000);
  try {
    const core = coreUrl || resolveConfig(readGlobalConfig(), navigator.language).corePath;
    url = new URL(`i18n/${locale}.json`, new URL(core, document.baseURI)).href;
    const res = await fetch(url, {
      integrity: __AW_LOCALE_SRI__[locale],
      mode: 'cors',
      credentials: 'omit',
      signal: ac.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const pack = (await res.json()) as Translation | null;
    if (typeof pack?.title !== 'string') throw new TypeError('not a locale pack');
    return (translations[locale] = pack);
  } catch (err) {
    warnIfDebug(`locale pack "${locale}" failed to load; using English`, err);
    dispatchWidgetEvent('error', { phase: 'locale-load', url, source: 'loader' });
    return (translations[locale] = en);
  } finally {
    clearTimeout(timer);
  }
}
