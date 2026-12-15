import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  collectReadableText,
  ttsActive,
  ttsStart,
  ttsStop,
  ttsSupported,
} from '../src/features/tts.js';

// jsdom ships no Web Speech API: stub the surface tts.ts touches.
interface StubUtterance {
  text: string;
  lang: string;
  rate: number;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

describe('tts', () => {
  let speak: ReturnType<typeof vi.fn<(u: StubUtterance) => void>>;
  let cancel: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    speak = vi.fn<(u: StubUtterance) => void>();
    cancel = vi.fn();
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        rate = 1;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal('speechSynthesis', { speak, cancel });
  });

  afterEach(() => {
    ttsStop();
    vi.unstubAllGlobals();
  });

  const spoken = (): StubUtterance => speak.mock.calls[0]![0];

  it('speaks the text with the BCP 47 tag of the locale and the given rate', () => {
    expect(ttsSupported()).toBe(true);
    expect(ttsStart('Hallo Welt', 'de', 1.25)).toBe(true);
    expect(ttsActive()).toBe(true);
    expect(spoken()).toMatchObject({ text: 'Hallo Welt', lang: 'de-DE', rate: 1.25 });
  });

  it('cancels a running utterance before starting the next', () => {
    ttsStart('first', 'en');
    cancel.mockClear();
    ttsStart('second', 'en');
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledTimes(2);
  });

  it('turns inactive when the utterance ends or fails', () => {
    ttsStart('one', 'en');
    spoken().onend?.();
    expect(ttsActive()).toBe(false);

    speak.mockClear();
    ttsStart('two', 'en');
    expect(ttsActive()).toBe(true);
    spoken().onerror?.();
    expect(ttsActive()).toBe(false);
  });

  it('refuses blank text', () => {
    expect(ttsStart('   ', 'en')).toBe(false);
    expect(speak).not.toHaveBeenCalled();
    expect(ttsActive()).toBe(false);
  });

  it('stop cancels speech and resets the active flag', () => {
    ttsStart('text', 'en');
    ttsStop();
    expect(cancel).toHaveBeenCalled();
    expect(ttsActive()).toBe(false);
  });

  it('is unsupported and inert without the Web Speech API', () => {
    vi.unstubAllGlobals();
    expect(ttsSupported()).toBe(false);
    expect(ttsStart('text', 'en')).toBe(false);
    expect(() => ttsStop()).not.toThrow();
  });
});

describe('collectReadableText', () => {
  afterEach(() => document.body.replaceChildren());

  it('skips scripts, hidden content and the widget UI and collapses whitespace', () => {
    document.body.innerHTML =
      '<h1>Title</h1>\n  <p>Body   text</p><script>var x = 1;</script><style>p{}</style>' +
      '<div aria-hidden="true">hidden</div><div data-aw-panel="1">panel</div>' +
      '<button data-aw-fab="1">fab</button>';
    expect(collectReadableText()).toBe('Title Body text');
  });

  it('reads from a given root and caps the length', () => {
    document.body.innerHTML = '<main id="m">abcdefghij</main><p>outside</p>';
    expect(collectReadableText(document.getElementById('m')!, 4)).toBe('abcd');
  });
});
