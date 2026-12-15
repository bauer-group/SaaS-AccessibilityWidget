/**
 * Web Speech API stand-in for the jsdom unit tests: jsdom ships neither
 * speechSynthesis nor SpeechSynthesisUtterance. Records every utterance
 * and lets a test end or fail it, as an engine would.
 */
import { vi } from 'vitest';

export interface FakeUtterance {
  text: string;
  lang: string;
  rate: number;
  voice: SpeechSynthesisVoice | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export interface SpeechStub {
  /** Every utterance passed to speak(), oldest first. */
  spoken: FakeUtterance[];
  speak: ReturnType<typeof vi.fn<(u: FakeUtterance) => void>>;
  cancel: ReturnType<typeof vi.fn<() => void>>;
  /** The voices getVoices() returns. */
  voices: Partial<SpeechSynthesisVoice>[];
  /** The utterance spoken last. */
  last(): FakeUtterance;
  /** Texts of all utterances spoken so far. */
  texts(): string[];
  /** End the last utterance normally. */
  finish(): void;
}

/** Install the stub; undo with `vi.unstubAllGlobals()`. */
export function stubSpeech(): SpeechStub {
  const stub: SpeechStub = {
    spoken: [],
    speak: vi.fn((u: FakeUtterance) => {
      stub.spoken.push(u);
    }),
    cancel: vi.fn(),
    voices: [],
    last: () => stub.spoken[stub.spoken.length - 1]!,
    texts: () => stub.spoken.map((u) => u.text),
    finish: () => stub.last().onend?.(),
  };
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class implements FakeUtterance {
      lang = '';
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    },
  );
  vi.stubGlobal('speechSynthesis', {
    speak: stub.speak,
    cancel: stub.cancel,
    getVoices: () => stub.voices,
  });
  return stub;
}
