import { afterEach, describe, it, expect, vi } from 'vitest';
import { resolveConfig } from '../src/config.js';
import type { WidgetConfig } from '../src/types/widget.js';

describe('resolveConfig — defaults', () => {
  it('applies sensible defaults when given undefined', () => {
    const cfg = resolveConfig(undefined, 'en-US');
    expect(cfg.corePath).toBe('/accessibility-widget/accessibility-widget-core.min.js');
    expect(cfg.position).toBe('bottom-right');
    expect(cfg.offset).toEqual({ x: 20, y: 20 });
    expect(cfg.zIndex).toBe(2_147_483_646);
    expect(cfg.primaryColor).toBe('#0058a3');
    expect(cfg.storageKey).toBe('accessibility-widget');
    expect(cfg.hideOnPrint).toBe(true);
    expect(cfg.debug).toBe(false);
    expect(cfg.locale).toBe('en');
    expect(cfg.coreIntegrity).toBeNull();
    expect(cfg.statementUrl).toBeNull();
    expect(cfg.buttonLabel).toBeNull();
    expect(cfg.initialFeatures).toEqual({});
    expect(cfg.disabledFeatures.size).toBe(0);
  });

  // ARCH-11: 2.0 removed respectReducedMotion, which no release ever read.
  // A 1.x config that still sets it resolves as if it did not.
  it('ignores the removed respectReducedMotion key', () => {
    const legacy = { locale: 'de', respectReducedMotion: false } as WidgetConfig;
    expect(resolveConfig(legacy, 'en-US')).toEqual(resolveConfig({ locale: 'de' }, 'en-US'));
  });
});

describe('resolveConfig — locale', () => {
  it('uses explicit locale over navigator', () => {
    expect(resolveConfig({ locale: 'de' }, 'en-US').locale).toBe('de');
  });

  // V2-02: English since 2.0 (German in 1.x).
  it('falls back to en for unsupported navigator language', () => {
    // is (Icelandic) is intentionally NOT in SUPPORTED_LOCALES.
    expect(resolveConfig({ locale: 'auto' }, 'is-IS').locale).toBe('en');
    expect(resolveConfig({}, 'is-IS').locale).toBe('en');
  });

  it('falls back to a supported fallbackLocale instead', () => {
    expect(resolveConfig({ fallbackLocale: 'de' }, 'is-IS').locale).toBe('de');
    expect(resolveConfig({ locale: 'auto', fallbackLocale: 'lv' }, 'is-IS').locale).toBe('lv');
    expect(resolveConfig({ locale: 'xx' as never, fallbackLocale: 'fr' }, 'is').locale).toBe('fr');
  });

  it('applies fallbackLocale only when nothing else matches', () => {
    expect(resolveConfig({ locale: 'it', fallbackLocale: 'de' }, 'is-IS').locale).toBe('it');
    expect(resolveConfig({ fallbackLocale: 'de' }, 'sv-SE').locale).toBe('sv');
  });

  it('ignores an unsupported fallbackLocale, with a debug warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const values = ['de-AT', 'DE', 'auto', 7];
    for (const value of values) {
      expect(resolveConfig({ fallbackLocale: value as never }, 'is-IS').locale).toBe('en');
    }
    expect(warn).not.toHaveBeenCalled();
    window.AccessibilityWidgetConfig = { debug: true };
    try {
      for (const value of values) {
        resolveConfig({ fallbackLocale: value as never, debug: true }, 'is-IS');
      }
      expect(warn.mock.calls.map(([msg]) => String(msg))).toEqual(
        values.map((v) => `[aw] config.fallbackLocale "${v}" is not supported; using 'en'`),
      );
      warn.mockClear();
      resolveConfig({ fallbackLocale: 'de', debug: true }, 'is-IS');
      expect(warn).not.toHaveBeenCalled();
    } finally {
      delete window.AccessibilityWidgetConfig;
      warn.mockRestore();
    }
  });

  it('resolves Latvian from the navigator language', () => {
    expect(resolveConfig({ locale: 'auto' }, 'lv-LV').locale).toBe('lv');
  });

  it('resolves the other EU languages from the navigator language (FEAT-10)', () => {
    const tags = ['bg-BG', 'hr-HR', 'da-DK', 'et-EE', 'fi-FI', 'ga-IE', 'lt-LT', 'mt-MT'];
    for (const tag of [...tags, 'sk-SK', 'sl-SI']) {
      expect(resolveConfig({ locale: 'auto' }, tag).locale).toBe(tag.slice(0, 2));
    }
  });

  it('respects BCP47 primary subtag', () => {
    expect(resolveConfig({ locale: 'auto' }, 'pt-BR').locale).toBe('pt');
    expect(resolveConfig({ locale: 'auto' }, 'zh-Hans-CN').locale).toBe('zh');
  });

  // PLAT-09: the loader's rule, so FAB label and panel agree.
  describe('with <html lang>', () => {
    afterEach(() => document.documentElement.removeAttribute('lang'));

    it('prefers a supported page language over the browser language', () => {
      document.documentElement.lang = 'it-CH';
      expect(resolveConfig({ locale: 'auto' }, 'en-US').locale).toBe('it');
      expect(resolveConfig({}, 'en-US').locale).toBe('it');
    });

    it('falls back to the browser language for an unsupported page language', () => {
      document.documentElement.lang = 'is';
      expect(resolveConfig({ locale: 'auto' }, 'fr-FR').locale).toBe('fr');
    });

    it('detects for an unsupported configured locale, too', () => {
      document.documentElement.lang = 'nl';
      expect(resolveConfig({ locale: 'xx' as never }, 'en').locale).toBe('nl');
    });
  });
});

describe('resolveConfig — offset + zIndex', () => {
  it('keeps user-supplied offset', () => {
    expect(resolveConfig({ offset: { x: 80, y: 120 } }, 'de').offset).toEqual({ x: 80, y: 120 });
  });

  it('merges partial offset with defaults', () => {
    expect(resolveConfig({ offset: { x: 40 } }, 'de').offset).toEqual({ x: 40, y: 20 });
  });

  it('falls back to default offset when non-finite', () => {
    expect(resolveConfig({ offset: { x: NaN, y: Infinity } }, 'de').offset).toEqual({
      x: 20,
      y: 20,
    });
  });

  it('keeps user-supplied zIndex', () => {
    expect(resolveConfig({ zIndex: 9999 }, 'de').zIndex).toBe(9999);
  });

  it('falls back for non-finite zIndex', () => {
    expect(resolveConfig({ zIndex: NaN }, 'de').zIndex).toBe(2_147_483_646);
  });
});

describe('resolveConfig — color', () => {
  it('keeps user-supplied primaryColor', () => {
    expect(resolveConfig({ primaryColor: '#ff0000' }, 'de').primaryColor).toBe('#ff0000');
  });

  it('accepts CSS functional forms', () => {
    expect(resolveConfig({ primaryColor: 'rgb(10, 20, 30)' }, 'de').primaryColor).toBe(
      'rgb(10, 20, 30)',
    );
    expect(resolveConfig({ primaryColor: 'oklch(0.7 0.2 250)' }, 'de').primaryColor).toBe(
      'oklch(0.7 0.2 250)',
    );
  });

  it('falls back when empty', () => {
    expect(resolveConfig({ primaryColor: '  ' }, 'de').primaryColor).toBe('#0058a3');
  });

  // SEC-07: like the loader, which leaves --aw-primary unset for these.
  it('falls back for a value that is no colour, with a debug warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const values = ['url(/beacon.png)', 'notacolor', 'red}body{display:none'];
    for (const value of values) {
      expect(resolveConfig({ primaryColor: value }, 'de').primaryColor).toBe('#0058a3');
    }
    expect(warn).not.toHaveBeenCalled();
    window.AccessibilityWidgetConfig = { debug: true };
    try {
      for (const value of values) resolveConfig({ primaryColor: value, debug: true }, 'de');
      expect(warn.mock.calls.map(([msg]) => String(msg))).toEqual(
        values.map(
          (v) => `[aw] config.primaryColor "${v}" is not a plain CSS colour; using default`,
        ),
      );
    } finally {
      delete window.AccessibilityWidgetConfig;
      warn.mockRestore();
    }
  });

  // SEC-07: like the loader. A substitution function is valid at parse time
  // for any property, so CSS.supports('color') accepts it whatever its
  // arguments; an escape spells var() too.
  it.each([
    'var(--x,url(/aw-beacon.png))',
    'var(--x,notacolor)',
    'v\\61r(--x,url(/p.png))',
    'env(x,url(/p.png))',
  ])('falls back for %s, a substitution function', (primaryColor) => {
    expect(CSS.supports('color', primaryColor)).toBe(true);
    expect(resolveConfig({ primaryColor }, 'de').primaryColor).toBe('#0058a3');
  });

  it('keeps plain colours, trimmed', () => {
    for (const color of ['rebeccapurple', 'rgb(0 0 0 / .5)', 'hsl(210 100% 32%)', 'transparent']) {
      expect(resolveConfig({ primaryColor: ` ${color} ` }, 'de').primaryColor).toBe(color);
    }
  });
});

describe('resolveConfig — textSizeMode (PLAT-02)', () => {
  it('is zoom by default and rem when set', () => {
    expect(resolveConfig({}, 'de').textSizeMode).toBe('zoom');
    expect(resolveConfig({ textSizeMode: 'zoom' }, 'de').textSizeMode).toBe('zoom');
    expect(resolveConfig({ textSizeMode: 'rem' }, 'de').textSizeMode).toBe('rem');
  });

  it('falls back to zoom for any other value, with a debug warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const odd = { textSizeMode: 'REM' as unknown as 'rem' };
    expect(resolveConfig(odd, 'de').textSizeMode).toBe('zoom');
    expect(warn).not.toHaveBeenCalled();
    window.AccessibilityWidgetConfig = { debug: true };
    try {
      expect(resolveConfig({ ...odd, debug: true }, 'de').textSizeMode).toBe('zoom');
      expect(String(warn.mock.calls[0]![0])).toBe(
        `[aw] config.textSizeMode "REM" is not 'zoom' or 'rem'; using 'zoom'`,
      );
    } finally {
      delete window.AccessibilityWidgetConfig;
      warn.mockRestore();
    }
  });
});

describe('resolveConfig — storageKey', () => {
  it('keeps user-supplied storageKey', () => {
    expect(resolveConfig({ storageKey: 'mycorp-a11y' }, 'de').storageKey).toBe('mycorp-a11y');
  });

  it('trims whitespace', () => {
    expect(resolveConfig({ storageKey: '  foo  ' }, 'de').storageKey).toBe('foo');
  });

  it('falls back when empty', () => {
    expect(resolveConfig({ storageKey: '' }, 'de').storageKey).toBe('accessibility-widget');
  });
});

describe('resolveConfig — disabledFeatures', () => {
  it('stores valid feature ids in a Set', () => {
    const cfg = resolveConfig({ disabledFeatures: ['tts', 'structureNav'] }, 'de');
    expect(cfg.disabledFeatures.has('tts')).toBe(true);
    expect(cfg.disabledFeatures.has('structureNav')).toBe(true);
    expect(cfg.disabledFeatures.has('fontSize')).toBe(false);
  });

  it('silently drops unknown feature ids', () => {
    const cfg = resolveConfig({ disabledFeatures: ['tts', 'not-a-real-feature' as never] }, 'de');
    expect(cfg.disabledFeatures.has('tts')).toBe(true);
    expect(cfg.disabledFeatures.size).toBe(1);
  });
});

describe('resolveConfig — initialFeatures', () => {
  it('keeps valid entries and coerces values to boolean', () => {
    const cfg = resolveConfig(
      { initialFeatures: { focusOutline: true, highlightLinks: 1 as unknown as boolean } },
      'de',
    );
    expect(cfg.initialFeatures).toEqual({ focusOutline: true, highlightLinks: true });
  });

  it('silently drops unknown feature ids', () => {
    const cfg = resolveConfig(
      {
        initialFeatures: {
          focusOutline: true,
          'not-a-feature': true,
        } as Record<string, boolean>,
      },
      'de',
    );
    expect(cfg.initialFeatures).toEqual({ focusOutline: true });
  });
});

describe('resolveConfig — statementUrl', () => {
  it('passes through normal URLs', () => {
    expect(resolveConfig({ statementUrl: '/accessibility' }, 'de').statementUrl).toBe(
      '/accessibility',
    );
    expect(resolveConfig({ statementUrl: 'https://example.com/a11y' }, 'de').statementUrl).toBe(
      'https://example.com/a11y',
    );
  });

  it('blocks javascript: scheme', () => {
    expect(resolveConfig({ statementUrl: 'javascript:alert(1)' }, 'de').statementUrl).toBeNull();
  });

  it('blocks data: scheme', () => {
    expect(
      resolveConfig({ statementUrl: 'data:text/html,<script>' }, 'de').statementUrl,
    ).toBeNull();
  });

  it('treats empty / whitespace as not set', () => {
    expect(resolveConfig({ statementUrl: '   ' }, 'de').statementUrl).toBeNull();
  });

  it('accepts mailto: links', () => {
    expect(resolveConfig({ statementUrl: 'mailto:a11y@example.com' }, 'de').statementUrl).toBe(
      'mailto:a11y@example.com',
    );
  });

  it.each([
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    '\n javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'vbscript:msgbox(1)',
  ])('blocks the scheme-filter bypass %j', (statementUrl) => {
    expect(resolveConfig({ statementUrl }, 'de').statementUrl).toBeNull();
  });
});

describe('resolveConfig — host links (FEAT-12)', () => {
  const FIELDS = ['feedbackUrl', 'easyLanguageUrl', 'signLanguageUrl'] as const;

  it.each(FIELDS)('%s defaults to null', (field) => {
    expect(resolveConfig(undefined, 'de')[field]).toBeNull();
    expect(resolveConfig({ [field]: '  ' }, 'de')[field]).toBeNull();
  });

  it.each(FIELDS)('%s takes http(s), mailto and relative URLs only', (field) => {
    for (const url of ['/page', 'https://example.com/a', 'mailto:a11y@example.com'])
      expect(resolveConfig({ [field]: url }, 'de')[field]).toBe(url);
    for (const url of [
      'javascript:alert(1)',
      'java\tscript:alert(1)',
      'data:text/html,x',
      '//evil',
    ])
      expect(resolveConfig({ [field]: url }, 'de')[field]).toBeNull();
  });

  it.each(FIELDS)('names %s in the debug warning about a rejected URL', (field) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.AccessibilityWidgetConfig = { debug: true };
    resolveConfig({ [field]: 'javascript:alert(1)', debug: true }, 'de');
    delete window.AccessibilityWidgetConfig;
    expect(warn.mock.calls.flat().join(' ')).toContain(`config.${field} "javascript:alert(1)"`);
    warn.mockRestore();
  });
});

describe('resolveConfig — disclaimer / hidePoweredBy', () => {
  it('disclaimer defaults to null (no footer paragraph)', () => {
    expect(resolveConfig(undefined, 'de').disclaimer).toBeNull();
    expect(resolveConfig({}, 'de').disclaimer).toBeNull();
  });

  it('disclaimer trims whitespace and drops empty strings', () => {
    expect(resolveConfig({ disclaimer: '   ' }, 'de').disclaimer).toBeNull();
    expect(resolveConfig({ disclaimer: '  hello  ' }, 'de').disclaimer).toBe('hello');
  });

  it('disclaimer passes non-empty text through verbatim', () => {
    const text = 'Feedback an barrierefreiheit@example.com';
    expect(resolveConfig({ disclaimer: text }, 'de').disclaimer).toBe(text);
  });

  it('hidePoweredBy defaults to false', () => {
    expect(resolveConfig(undefined, 'de').hidePoweredBy).toBe(false);
    expect(resolveConfig({}, 'de').hidePoweredBy).toBe(false);
  });

  it('hidePoweredBy coerces truthy values to true', () => {
    expect(resolveConfig({ hidePoweredBy: true }, 'de').hidePoweredBy).toBe(true);
  });
});

describe('resolveConfig — draggableFab', () => {
  it('defaults to false', () => {
    expect(resolveConfig(undefined, 'de').draggableFab).toBe(false);
    expect(resolveConfig({}, 'de').draggableFab).toBe(false);
  });

  it('passes through explicit true', () => {
    expect(resolveConfig({ draggableFab: true }, 'de').draggableFab).toBe(true);
  });

  it('is independent from the config.position anchor', () => {
    const cfg = resolveConfig({ position: 'top-left', draggableFab: true }, 'de');
    expect(cfg.position).toBe('top-left');
    expect(cfg.draggableFab).toBe(true);
  });
});

describe('resolveConfig — SRI', () => {
  it('keeps a user-supplied coreIntegrity', () => {
    const cfg = resolveConfig({ coreIntegrity: 'sha384-CORE' }, 'de');
    expect(cfg.coreIntegrity).toBe('sha384-CORE');
  });
});

// PLAT-04: the widget CSS is in the core since 2.0; no stylesheet loads.
describe('resolveConfig — cssPath and cssIntegrity', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, 'AccessibilityWidgetConfig');
  });

  it('ignores them, with a debug warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const input = { cssPath: '/x.css', cssIntegrity: 'sha384-CSS' };
    const cfg = resolveConfig(input, 'de');
    expect(Object.keys(cfg).filter((k) => k.startsWith('css'))).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
    window.AccessibilityWidgetConfig = { ...input, debug: true };
    resolveConfig(window.AccessibilityWidgetConfig, 'de');
    expect(warn.mock.calls.map(([msg]) => String(msg))).toEqual([
      '[aw] config.cssPath and config.cssIntegrity are ignored: the CSS is in the core',
    ]);
  });
});
