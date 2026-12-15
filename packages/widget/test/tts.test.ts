import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  readableText,
  sentences,
  ttsActive,
  ttsStart,
  ttsStop,
  ttsSupported,
} from '../src/features/tts.js';
import { stubSpeech, type SpeechStub } from './speech-stub.js';

const voice = (
  lang: string,
  localService: boolean,
  name = lang,
): Partial<SpeechSynthesisVoice> => ({
  lang,
  localService,
  name,
});

describe('sentences', () => {
  it('splits with Intl.Segmenter and collapses whitespace', () => {
    expect(sentences('Hello   world. How are  you? Fine!', 'en')).toEqual([
      'Hello world.',
      'How are you?',
      'Fine!',
    ]);
  });

  it('ends a sentence at a line break: innerText puts one between blocks', () => {
    expect(sentences('Title\nBody text.', 'en')).toEqual(['Title', 'Body text.']);
  });

  it('falls back to punctuation and line breaks for an invalid language tag', () => {
    // An invalid tag makes the Intl.Segmenter constructor throw.
    expect(sentences('Eins. Zwei!\nDrei', 'de_DE')).toEqual(['Eins.', 'Zwei!', 'Drei']);
  });

  it('falls back without Intl.Segmenter', () => {
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined });
    expect(sentences('One. Two?', 'en')).toEqual(['One.', 'Two?']);
    vi.unstubAllGlobals();
  });

  it('drops blank parts', () => {
    expect(sentences('  \n  ', 'en')).toEqual([]);
  });
});

describe('tts', () => {
  let speech: SpeechStub;
  let done: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    speech = stubSpeech();
    done = vi.fn<() => void>();
  });

  afterEach(() => {
    ttsStop();
    vi.unstubAllGlobals();
  });

  it('speaks sentence by sentence in the given language and speed', () => {
    expect(ttsSupported()).toBe(true);
    expect(ttsStart('Erster Satz. Zweiter Satz.', 'de', 1.25, done)).toBe(true);
    expect(ttsActive()).toBe(true);
    expect(speech.last()).toMatchObject({ text: 'Erster Satz.', lang: 'de', rate: 1.25 });
    speech.finish();
    expect(speech.texts()).toEqual(['Erster Satz.', 'Zweiter Satz.']);
    expect(done).not.toHaveBeenCalled();
    // The end of the last sentence ends reading.
    speech.finish();
    expect(done).toHaveBeenCalledTimes(1);
    expect(ttsActive()).toBe(false);
  });

  it('queues long text as many short utterances', () => {
    const text = Array.from({ length: 300 }, (_, i) => `Sentence number ${i}.`).join(' ');
    expect(text.length).toBeGreaterThan(4000);
    ttsStart(text, 'en', 1, done);
    for (let i = 0; i < 300; i++) speech.finish();
    expect(speech.spoken).toHaveLength(300);
    expect(Math.max(...speech.texts().map((t) => t.length))).toBeLessThan(30);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('prefers a local voice, also over a network voice of the exact region', () => {
    speech.voices = [
      voice('de-DE', false, 'net'),
      voice('de-AT', true, 'local'),
      voice('en-US', true),
    ];
    ttsStart('Hallo.', 'de-DE', 1, done);
    expect(speech.last().voice?.name).toBe('local');
  });

  it('prefers the exact region among local voices', () => {
    speech.voices = [voice('de-AT', true, 'at'), voice('de_DE', true, 'de')];
    ttsStart('Hallo.', 'de-DE', 1, done);
    expect(speech.last().voice?.name).toBe('de');
  });

  it('uses a network voice only when no local voice exists for the language', () => {
    speech.voices = [voice('fr-FR', false, 'net'), voice('en-US', true)];
    ttsStart('Bonjour.', 'fr', 1, done);
    expect(speech.last().voice?.name).toBe('net');
  });

  it('leaves the voice to the browser when none matches the language', () => {
    speech.voices = [voice('en-US', true)];
    ttsStart('Dzień dobry.', 'pl', 1, done);
    expect(speech.last().voice).toBeNull();
    expect(speech.last().lang).toBe('pl');
  });

  it('stop cancels speech, ends reading once and ignores late events', () => {
    ttsStart('One. Two.', 'en', 1, done);
    const first = speech.last();
    ttsStop();
    expect(speech.cancel).toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
    expect(ttsActive()).toBe(false);
    first.onend?.();
    first.onerror?.();
    expect(speech.spoken).toHaveLength(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('ends reading on an error, e.g. when another script cancels speech', () => {
    ttsStart('One. Two.', 'en', 1, done);
    speech.last().onerror?.();
    expect(done).toHaveBeenCalledTimes(1);
    expect(ttsActive()).toBe(false);
  });

  it('a new start ends the previous reading first', () => {
    const first = vi.fn<() => void>();
    ttsStart('One.', 'en', 1, first);
    ttsStart('Two.', 'en', 1, done);
    expect(first).toHaveBeenCalledTimes(1);
    expect(ttsActive()).toBe(true);
    expect(speech.last().text).toBe('Two.');
  });

  it('refuses blank text', () => {
    expect(ttsStart('   ', 'en', 1, done)).toBe(false);
    expect(speech.speak).not.toHaveBeenCalled();
    expect(ttsActive()).toBe(false);
  });

  it('is unsupported and inert without the Web Speech API', () => {
    vi.unstubAllGlobals();
    expect(ttsSupported()).toBe(false);
    expect(ttsStart('text', 'en', 1, done)).toBe(false);
    expect(() => ttsStop()).not.toThrow();
  });
});

describe('readableText', () => {
  const html = document.documentElement;

  afterEach(() => {
    document.body.replaceChildren();
    html.removeAttribute('lang');
    getSelection()?.removeAllRanges();
  });

  it('reads <main> in its language, not the page body', () => {
    html.lang = 'en';
    document.body.innerHTML = '<nav>Menu</nav><main lang="de">Hallo Welt.</main><p>Footer</p>';
    expect(readableText('fr')).toEqual(['Hallo Welt.', 'de']);
  });

  it('reads [role=main], then the first article, then the body', () => {
    document.body.innerHTML = '<div role="main">Main role.</div><article>Article.</article>';
    expect(readableText('en')[0]).toBe('Main role.');
    document.body.innerHTML = '<article>Article.</article><p>Other.</p>';
    expect(readableText('en')[0]).toBe('Article.');
    document.body.innerHTML = '<p>Just a page.</p>';
    expect(readableText('en')[0]).toBe('Just a page.');
  });

  it('skips a hidden <main>', () => {
    document.body.innerHTML = '<main hidden>Old view.</main><main>Current view.</main>';
    expect(readableText('en')[0]).toBe('Current view.');
  });

  it('falls back to <html lang>, then to the given locale, and normalizes "_"', () => {
    html.lang = 'pt_BR';
    document.body.innerHTML = '<main>Olá.</main>';
    expect(readableText('en')[1]).toBe('pt-BR');
    html.removeAttribute('lang');
    expect(readableText('en')[1]).toBe('en');
  });

  it('reads the selection, in the language of its element', () => {
    document.body.innerHTML = '<main>Main text.<p lang="es" id="p">Texto elegido.</p></main>';
    const p = document.getElementById('p')!;
    const range = document.createRange();
    range.selectNodeContents(p);
    getSelection()!.addRange(range);
    expect(readableText('en')).toEqual(['Texto elegido.', 'es']);
    // Selected with the mouse: it starts in the text node.
    getSelection()!.removeAllRanges();
    range.selectNodeContents(p.firstChild!);
    getSelection()!.addRange(range);
    expect(readableText('en')).toEqual(['Texto elegido.', 'es']);
  });

  it('takes the text while data-aw-reading hides aria-hidden content and the widget', () => {
    document.body.innerHTML = '<main>Text.</main>';
    let during = false;
    Object.defineProperty(document.querySelector('main')!, 'innerText', {
      get: () => {
        during = html.hasAttribute('data-aw-reading');
        return 'Text.';
      },
    });
    readableText('en');
    expect(during).toBe(true);
    expect(html.hasAttribute('data-aw-reading')).toBe(false);
  });
});
