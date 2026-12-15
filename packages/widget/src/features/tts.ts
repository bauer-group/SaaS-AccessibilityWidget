/**
 * Read aloud (PLAT-09) with the Web Speech API. Reads the selected text,
 * else the page's main content, in the language of that content (its
 * closest `lang`), not in the panel's language. The text is split into
 * sentences that are spoken one utterance at a time: engines cut long
 * single utterances off, and a pause or a new speed takes effect at once.
 *
 * Privacy: a local voice for the language is always preferred; network
 * voices, which send the text to the browser or OS vendor, are used only
 * when no local voice exists for it (docs/privacy.md).
 */

/** Selectable speeds, `SpeechSynthesisUtterance.rate` values. */
export const TTS_RATES = [0.75, 1, 1.25, 1.5] as const;

let queue: string[] = [];
let index = 0;
let lang = '';
let rate = 1;
let paused = false;
let current: SpeechSynthesisUtterance | null = null;
let done: (() => void) | null = null;

/**
 * Whether the browser can speak. Also asks for the voice list, which
 * Chrome fills asynchronously, so that a local voice is known by the time
 * reading starts (the panel calls this when it opens).
 */
export function ttsSupported(): boolean {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.getVoices();
  return true;
}

/** Reading, playing or paused. */
export function ttsActive(): boolean {
  return done !== null;
}

export function ttsPaused(): boolean {
  return paused;
}

/**
 * The text to read and its language: the selection, else `<main>`, else
 * the first `<article>`, else the page, in the language of its closest
 * `lang` (`fallback` if the page declares none). innerText skips what is
 * not rendered; widget.css also hides aria-hidden content and the widget's
 * own UI from it while `data-aw-reading` is set. No paint happens in
 * between, so the page never shows that state.
 */
export function readableText(fallback: string): [text: string, lang: string] {
  const html = document.documentElement;
  const sel = getSelection();
  const root =
    document.querySelector('main:not([hidden]),[role=main]') ??
    document.querySelector('article') ??
    document.body;
  html.setAttribute('data-aw-reading', '');
  const selected = sel?.toString().trim();
  const text = selected || (root as HTMLElement).innerText;
  html.removeAttribute('data-aw-reading');
  // A selection starts in a text node, or in an element (select all).
  const node = selected ? sel?.anchorNode : null;
  const from = (node?.nodeType === 1 ? (node as Element) : node?.parentElement) || root;
  return [text, (from.closest('[lang]')?.getAttribute('lang') || fallback).replace(/_/g, '-')];
}

/**
 * Sentences of `text`, by Intl.Segmenter, else (Firefox < 125, or an
 * invalid language tag) after sentence punctuation and line breaks.
 */
export function sentences(text: string, language: string): string[] {
  let parts: string[];
  try {
    parts = Array.from(
      new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text),
      (s) => s.segment,
    );
  } catch {
    parts = text.match(/[^.!?。！？\n]+[.!?。！？]*/g) ?? [];
  }
  return parts.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

/** The best voice for `tag`: local before network, exact region before base language. */
function voiceFor(tag: string): SpeechSynthesisVoice | undefined {
  const want = tag.toLowerCase();
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = 0;
  for (const voice of speechSynthesis.getVoices()) {
    // Android reports e.g. "de_DE".
    const have = voice.lang.toLowerCase().replace('_', '-');
    if (have.split('-')[0] !== want.split('-')[0]) continue;
    const score = (voice.localService ? 4 : 1) + (have === want ? 2 : 0);
    if (score > bestScore) [best, bestScore] = [voice, score];
  }
  return best;
}

function speak(): void {
  const text = queue[index];
  if (text === undefined) return ttsStop();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = rate;
  const voice = voiceFor(lang);
  if (voice) u.voice = voice;
  // Events of an utterance cut off by pause, speed or stop are stale.
  u.onend = () => {
    if (u !== current) return;
    index++;
    speak();
  };
  // Also "interrupted" / "canceled" when another script cancels speech.
  u.onerror = () => {
    if (u === current) ttsStop();
  };
  current = u;
  speechSynthesis.speak(u);
}

/** Cut off the current utterance; its events no longer count. */
function cut(): void {
  current = null;
  speechSynthesis.cancel();
}

/**
 * Read `text` aloud in `language` at `speed`. `onDone` runs once reading
 * ends: at the end of the text, on an error, or on ttsStop(). Returns
 * false (and reads nothing) without speech support or readable text.
 */
export function ttsStart(
  text: string,
  language: string,
  speed: number,
  onDone: () => void,
): boolean {
  ttsStop();
  if (!ttsSupported()) return false;
  queue = sentences(text, language);
  if (!queue.length) return false;
  [index, lang, rate, done] = [0, language, speed, onDone];
  speak();
  return true;
}

/** Pause (cut off the current sentence) or resume (from its start). */
export function ttsPause(on: boolean): void {
  if (!done || on === paused) return;
  paused = on;
  if (on) cut();
  else speak();
}

/** Speed for the next sentence; the current one starts over at it. */
export function ttsRate(speed: number): void {
  rate = speed;
  if (!done || paused) return;
  cut();
  speak();
}

export function ttsStop(): void {
  const onDone = done;
  done = null;
  queue = [];
  paused = false;
  if (ttsSupported()) cut();
  onDone?.();
}
