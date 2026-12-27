import { describe, it, expect, beforeEach } from 'vitest';
import { loadState, saveState } from '../src/state.js';
import { createDefaultState } from '../src/shared/state.js';
import type { WidgetState } from '../src/types/index.js';

describe('state module', () => {
  beforeEach(() => localStorage.clear());

  it('returns a pristine default state', () => {
    const s = createDefaultState();
    expect(s.fontSizeLevel).toBe(1);
    expect(s.contrastMode).toBe('off');
    expect(Object.values(s.features).some(Boolean)).toBe(false);
  });

  // FEAT-14: a saturation level is one of its steps, else the default.
  it('keeps a valid saturation level and drops any other', () => {
    expect(createDefaultState().saturationLevel).toBe(1);
    for (const [stored, read] of [
      [0.5, 0.5],
      [2, 2],
      [3, 1],
      ['2', 1],
    ] as const) {
      localStorage.setItem('aw-sat', JSON.stringify({ saturationLevel: stored }));
      expect(loadState('aw-sat').saturationLevel, String(stored)).toBe(read);
    }
  });

  it('round-trips through localStorage', () => {
    const s = createDefaultState();
    s.features.fontSize = true;
    s.fontSizeLevel = 1.4;
    saveState('aw-test', s);
    const loaded = loadState('aw-test');
    expect(loaded.features.fontSize).toBe(true);
    expect(loaded.fontSizeLevel).toBe(1.4);
  });

  it('merges partial persisted state with defaults', () => {
    localStorage.setItem('aw-partial', JSON.stringify({ fontSizeLevel: 1.6 }));
    const loaded = loadState('aw-partial');
    expect(loaded.fontSizeLevel).toBe(1.6);
    expect(loaded.contrastMode).toBe('off');
    expect(Object.keys(loaded.features).length).toBeGreaterThan(0);
  });

  it('returns defaults on corrupt JSON', () => {
    localStorage.setItem('aw-corrupt', '{not json');
    const loaded = loadState('aw-corrupt');
    expect(loaded).toEqual(createDefaultState());
  });

  it('preserves locale override across load/save — otherwise any feature toggle wipes it', () => {
    localStorage.setItem(
      'aw-pref',
      JSON.stringify({ features: {}, fontSizeLevel: 1, locale: 'ja' }),
    );
    const loaded = loadState('aw-pref');
    expect(loaded.locale).toBe('ja');

    // Simulate a feature toggle that re-saves the loaded state — locale must survive.
    loaded.features.bigCursor = true;
    saveState('aw-pref', loaded);
    expect(loadState('aw-pref').locale).toBe('ja');
  });

  it('drops an unsupported locale string rather than trusting it', () => {
    localStorage.setItem('aw-bad', JSON.stringify({ features: {}, locale: 'xx' }));
    expect(loadState('aw-bad').locale).toBeUndefined();
  });

  it('preserves fabPosition across load/save', () => {
    localStorage.setItem(
      'aw-fab',
      JSON.stringify({ features: {}, fabPosition: { x: 120, y: 340 } }),
    );
    const loaded = loadState('aw-fab');
    expect(loaded.fabPosition).toEqual({ x: 120, y: 340 });
    saveState('aw-fab', loaded);
    expect(loadState('aw-fab').fabPosition).toEqual({ x: 120, y: 340 });
  });

  // V1-03: the host's initialFeatures stand in for features nothing stored.
  describe('initialFeatures', () => {
    const initial = { focusOutline: true, highlightLinks: true };

    it('are in force while nothing is stored, and stored by the first save', () => {
      const loaded = loadState('aw-seed', initial);
      expect(loaded.features).toMatchObject(initial);
      expect(localStorage.getItem('aw-seed')).toBeNull();
      loaded.features.grayscale = true;
      saveState('aw-seed', loaded);
      expect(loadState('aw-seed').features).toMatchObject({ ...initial, grayscale: true });
    });

    it('still apply when only a FAB position is stored', () => {
      localStorage.setItem('aw-seed', JSON.stringify({ fabPosition: { x: 1, y: 2 } }));
      const loaded = loadState('aw-seed', initial);
      expect(loaded.features).toMatchObject(initial);
      expect(loaded.fabPosition).toEqual({ x: 1, y: 2 });
    });

    it('give way to stored features entirely', () => {
      localStorage.setItem('aw-seed', JSON.stringify({ features: { grayscale: true } }));
      expect(loadState('aw-seed', initial).features).toMatchObject({
        grayscale: true,
        focusOutline: false,
        highlightLinks: false,
      });
    });

    it('also apply when the storage cannot be read', () => {
      localStorage.setItem('aw-seed', '{not json');
      expect(loadState('aw-seed', initial).features).toMatchObject(initial);
    });

    it('leave the levels of the features they do not switch on at their default', () => {
      expect(loadState('aw-seed', { fontSize: true, contrast: false })).toEqual({
        ...createDefaultState(),
        features: { ...createDefaultState().features, fontSize: true },
        fontSizeLevel: 1.2,
      });
    });

    it('change no stored level, not even a default one stored with its feature on', () => {
      localStorage.setItem(
        'aw-seed',
        JSON.stringify({ features: { fontSize: true }, fontSizeLevel: 1 }),
      );
      expect(loadState('aw-seed', { fontSize: true }).fontSizeLevel).toBe(1);
    });
  });

  // ARCH-06: read aloud and structure navigation are session-only toggles.
  describe('session-only toggles', () => {
    it('stores read aloud and structure navigation off, without changing the state', () => {
      const s = createDefaultState();
      s.features.tts = true;
      s.features.structureNav = true;
      s.features.grayscale = true;
      saveState('aw-session', s);
      const stored = JSON.parse(localStorage.getItem('aw-session')!) as WidgetState;
      expect(stored.features).toMatchObject({ tts: false, structureNav: false, grayscale: true });
      expect(s.features.tts && s.features.structureNav).toBe(true);
    });

    it('drops the flags a 1.5 widget stored, so they do not come back after a reload', () => {
      localStorage.setItem(
        'aw-15',
        JSON.stringify({ features: { tts: true, structureNav: true, readingMask: true } }),
      );
      const loaded = loadState('aw-15');
      expect(loaded.features).toMatchObject({ tts: false, structureNav: false, readingMask: true });
      saveState('aw-15', loaded);
      expect(localStorage.getItem('aw-15')).toContain('"tts":false');
    });
  });

  describe('untrusted-payload validation', () => {
    it('clamps an out-of-domain contrastMode to the default', () => {
      localStorage.setItem('aw-poison', JSON.stringify({ contrastMode: '"] html{display:none}' }));
      expect(loadState('aw-poison').contrastMode).toBe('off');
    });

    it('rejects a step value that is not one of the known steps', () => {
      localStorage.setItem('aw-poison', JSON.stringify({ fontSizeLevel: 9999 }));
      expect(loadState('aw-poison').fontSizeLevel).toBe(1);
    });

    // FEAT-08: the top letter-spacing step moved from 0.1 em to the WCAG
    // 1.4.12 value 0.12 em; stored 0.1 migrates to it transparently.
    it('migrates a stored letter spacing of 0.1 to 0.12 and keeps 0.12', () => {
      localStorage.setItem('aw-ls', JSON.stringify({ letterSpacingLevel: 0.1 }));
      expect(loadState('aw-ls').letterSpacingLevel).toBe(0.12);
      localStorage.setItem('aw-ls', JSON.stringify({ letterSpacingLevel: 0.12 }));
      expect(loadState('aw-ls').letterSpacingLevel).toBe(0.12);
    });

    it('defaults the new textSpacing feature to off for states stored before it', () => {
      localStorage.setItem('aw-old', JSON.stringify({ features: { grayscale: true } }));
      expect(loadState('aw-old').features.textSpacing).toBe(false);
    });

    it('keeps a valid non-default step value', () => {
      localStorage.setItem('aw-ok', JSON.stringify({ lineHeightLevel: 1.8 }));
      expect(loadState('aw-ok').lineHeightLevel).toBe(1.8);
    });

    it('drops unknown feature keys, coerces values to boolean, and resists proto pollution', () => {
      // Raw JSON string — a literal "__proto__" key is the actual pollution
      // vector (an object-literal __proto__ would set the prototype instead).
      localStorage.setItem(
        'aw-poison',
        '{"features":{"grayscale":1,"bogus":true},"__proto__":{"polluted":true}}',
      );
      const loaded = loadState('aw-poison');
      expect(loaded.features.grayscale).toBe(true);
      expect((loaded.features as Record<string, unknown>).bogus).toBeUndefined();
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });

    it('coerces a non-boolean oversized flag', () => {
      localStorage.setItem('aw-poison', JSON.stringify({ oversized: 'yes' }));
      expect(loadState('aw-poison').oversized).toBe(true);
    });

    // FEAT-04: the values a profile replaced flow back into the state when
    // it is taken back, so they get the same validation as the state itself.
    it('keeps valid profileUndo entries and drops everything else', () => {
      localStorage.setItem(
        'aw-poison',
        JSON.stringify({
          profileUndo: {
            easierToSee: {
              bigCursor: 0,
              fontSizeLevel: 1.2,
              contrastMode: 'off',
              lineHeightLevel: 9,
              letterSpacingLevel: 'x',
              bogus: true,
            },
            easierToOperate: 'nope',
            hacker: { grayscale: true },
          },
        }),
      );
      expect(loadState('aw-poison').profileUndo).toEqual({
        easierToSee: { bigCursor: false, fontSizeLevel: 1.2, contrastMode: 'off' },
      });
    });

    // A11Y-11: the corner ends up in a class name of the FAB and the panel.
    it('keeps a valid fabCorner and drops any other value', () => {
      localStorage.setItem('aw-ok', JSON.stringify({ fabCorner: 'top-left' }));
      expect(loadState('aw-ok').fabCorner).toBe('top-left');
      localStorage.setItem('aw-poison', JSON.stringify({ fabCorner: 'top-left x" onclick' }));
      expect('fabCorner' in loadState('aw-poison')).toBe(false);
    });

    it('keeps a known read-aloud speed and drops any other value (PLAT-09)', () => {
      localStorage.setItem('aw-ok', JSON.stringify({ ttsRate: 1.25 }));
      expect(loadState('aw-ok').ttsRate).toBe(1.25);
      for (const ttsRate of [10, '1.25', null]) {
        localStorage.setItem('aw-poison', JSON.stringify({ ttsRate }));
        expect('ttsRate' in loadState('aw-poison')).toBe(false);
      }
    });

    // FEAT-04: 2.0 removed the "blind" profile; a record of it stored by
    // 1.x goes, the rest of the state loads as stored.
    it('drops the undo record of the removed blind profile', () => {
      localStorage.setItem(
        'aw-ok',
        JSON.stringify({
          features: { highlightLinks: true, focusOutline: true },
          profileUndo: {
            blind: { highlightLinks: false, focusOutline: false },
            easierToOperate: { bigCursor: false },
          },
        }),
      );
      const loaded = loadState('aw-ok');
      expect(loaded.features.highlightLinks).toBe(true);
      expect(loaded.features.focusOutline).toBe(true);
      expect(loaded.profileUndo).toEqual({ easierToOperate: { bigCursor: false } });
    });

    // FEAT-04: 2.0 renamed the presets after what they do. A record stored
    // under a 1.x ID moves to the 2.0 ID; where both are stored, the 2.0
    // one wins.
    it('moves undo records stored under the 1.x profile IDs to the 2.0 IDs', () => {
      localStorage.setItem(
        'aw-ok',
        JSON.stringify({
          profileUndo: {
            visionImpaired: { contrast: false, fontSizeLevel: 1.2 },
            motor: { bigCursor: false },
            cognitive: { readingGuide: false },
            seizureSafe: { grayscale: false },
            adhd: { readingMask: false },
            easierToOperate: { bigCursor: true },
          },
        }),
      );
      expect(loadState('aw-ok').profileUndo).toEqual({
        easierToSee: { contrast: false, fontSizeLevel: 1.2 },
        easierToOperate: { bigCursor: true },
        easierToRead: { readingGuide: false },
        reduceMotion: { grayscale: false },
        fewerDistractions: { readingMask: false },
      });
    });

    it('omits profileUndo when none was stored', () => {
      localStorage.setItem('aw-ok', JSON.stringify({ profileUndo: null }));
      expect('profileUndo' in loadState('aw-ok')).toBe(false);
    });

    // A key naming an Object.prototype member used to throw in the check,
    // which dropped the whole stored state for the defaults.
    it('drops a profileUndo key such as "constructor" and keeps the rest', () => {
      localStorage.setItem(
        'aw-poison',
        JSON.stringify({
          features: { grayscale: true },
          profileUndo: {
            easierToOperate: { constructor: 1, bigCursor: true, letterSpacingLevel: 0.1 },
          },
        }),
      );
      const loaded = loadState('aw-poison');
      expect(loaded.features.grayscale).toBe(true);
      expect(loaded.profileUndo).toEqual({
        easierToOperate: { bigCursor: true, letterSpacingLevel: 0.12 },
      });
    });

    // JSON.parse reads 1e999 as Infinity.
    it('keeps a FAB position only with finite coordinates', () => {
      localStorage.setItem('aw-poison', '{"fabPosition":{"x":1e999,"y":2}}');
      expect('fabPosition' in loadState('aw-poison')).toBe(false);
      localStorage.setItem('aw-poison', '{"fabPosition":{"x":"1","y":2}}');
      expect('fabPosition' in loadState('aw-poison')).toBe(false);
    });
  });
});
