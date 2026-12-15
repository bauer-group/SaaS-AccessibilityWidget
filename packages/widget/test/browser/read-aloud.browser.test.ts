/**
 * Read aloud (PLAT-09) in real engines: what innerText yields for a real
 * layout (hidden content, aria-hidden content, the open panel), sentence
 * segmentation with the engine's own Intl.Segmenter, and the queue of
 * utterances. Speech itself is stubbed in the host page — headless engines
 * have no dependable voices — so every utterance is recorded and ended by
 * the test, as an engine would.
 */
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget, stubSpeech, type Host, type Speech } from './helpers.js';

/**
 * Start reading from the keyboard (WebKit does not focus a clicked button);
 * returns the tile.
 */
async function start(host: Host): Promise<HTMLElement> {
  const panel = await host.openPanel();
  const tile = panel.querySelector<HTMLElement>('[data-feature="tts"]')!;
  tile.focus();
  await userEvent.keyboard('{Enter}');
  return tile;
}

/** Play the whole queue: end every utterance in turn. */
function playAll(speech: Speech): string[] {
  for (let i = 0; i < 100 && speech.spoken.length > i; i++) speech.spoken[i]!.onend?.();
  return speech.spoken.map((u) => u.text);
}

const SR_ONLY = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)';

describe('read aloud: what is read (PLAT-09)', () => {
  it('reads only the rendered text of <main>, sentence by sentence, in its language', async () => {
    const host = await mountWidget({
      lang: 'en',
      body:
        '<header><p>Site header.</p></header>' +
        '<main lang="de"><h1>Titel <span aria-hidden="true">icon_star</span></h1>' +
        '<p>Erster Satz. Zweiter Satz? <span style="display:none">Versteckt.</span>' +
        '<span hidden>Auch versteckt.</span></p>' +
        `<p style="${SR_ONLY}">Für Screenreader.</p>` +
        '<ul><li>Punkt eins</li><li>Punkt zwei</li></ul>' +
        '<div aria-hidden="true"><p>Deko-Text.</p></div></main>',
    });
    const speech = stubSpeech(host);
    await start(host);
    expect(playAll(speech)).toEqual([
      'Titel',
      'Erster Satz.',
      'Zweiter Satz?',
      'Für Screenreader.',
      'Punkt eins',
      'Punkt zwei',
    ]);
    expect(new Set(speech.spoken.map((u) => u.lang))).toEqual(new Set(['de']));
    // The page shows aria-hidden content again: the rule applied only while reading.
    expect(host.doc.documentElement.hasAttribute('data-aw-reading')).toBe(false);
    const deco = host.doc.querySelector('[aria-hidden="true"] p')!;
    expect(host.win.getComputedStyle(deco).visibility).toBe('visible');
  });

  it('never reads the open panel when it falls back to the page body', async () => {
    const host = await mountWidget({ body: '<h1>Plain page</h1><p>Only text here.</p>' });
    const speech = stubSpeech(host);
    await start(host);
    expect(playAll(speech)).toEqual(['Plain page', 'Only text here.']);
  });

  it('reads the selection instead of the page', async () => {
    const host = await mountWidget({
      body: '<main><p>Not this.</p><p id="pick" lang="fr">Seulement ceci. Et cela.</p></main>',
    });
    const speech = stubSpeech(host);
    const range = host.doc.createRange();
    range.selectNodeContents(host.doc.getElementById('pick')!.firstChild!);
    host.win.getSelection()!.addRange(range);
    await start(host);
    expect(playAll(speech)).toEqual(['Seulement ceci.', 'Et cela.']);
    expect(speech.spoken[0]!.lang).toBe('fr');
  });

  it('queues a long page as short utterances, never one big one', async () => {
    const paragraphs = Array.from(
      { length: 40 },
      (_, i) => `<p>Paragraph ${i} has a first sentence. And a second one, a little longer.</p>`,
    ).join('');
    const host = await mountWidget({ body: `<main>${paragraphs}</main>` });
    const speech = stubSpeech(host);
    await start(host);
    const texts = playAll(speech);
    expect(texts.join(' ').length).toBeGreaterThan(2500);
    expect(texts).toHaveLength(80);
    expect(Math.max(...texts.map((t) => t.length))).toBeLessThan(50);
  });

  it('chooses a local voice of the page language over a network voice', async () => {
    const host = await mountWidget({ lang: 'de', body: '<main><p>Hallo Welt.</p></main>' });
    const speech = stubSpeech(host, [
      { name: 'Google Deutsch', lang: 'de-DE', localService: false },
      { name: 'Hedda', lang: 'de-DE', localService: true },
      { name: 'Zira', lang: 'en-US', localService: true },
    ]);
    await start(host);
    expect(speech.spoken[0]!.voice?.name).toBe('Hedda');
  });
});

describe('read aloud: the switch and its controls (PLAT-09)', () => {
  it('keeps focus on the switch, then switches off when the text has been read', async () => {
    const host = await mountWidget({ body: '<main><p>One. Two.</p></main>' });
    const speech = stubSpeech(host);
    const tile = await start(host);
    expect(host.doc.activeElement).toBe(tile);
    expect(tile.getAttribute('aria-checked')).toBe('true');
    const row = host.panel()!.querySelector<HTMLElement>('.aw-tts')!;
    expect(host.win.getComputedStyle(row).display).toBe('flex');
    playAll(speech);
    expect(tile.getAttribute('aria-checked')).toBe('false');
    expect(host.win.getComputedStyle(row).display).toBe('none');
    await expect.poll(() => host.liveText()).toBe('Read aloud (TTS): Off');
  });

  it('pauses with the keyboard and changes speed with the arrow keys', async () => {
    const host = await mountWidget({ body: '<main><p>One. Two.</p></main>' });
    const speech = stubSpeech(host);
    await start(host);
    // After the tiles and the contrast row, in DOM order.
    const contrast = host.panel()!.querySelector<HTMLElement>('[role=radio][aria-checked=true]')!;
    contrast.focus();
    await userEvent.keyboard('{Tab}');
    const pause = host.doc.activeElement as HTMLElement;
    expect(pause.getAttribute('data-aw-action')).toBe('pause');
    await userEvent.keyboard('{Enter}');
    expect(pause.getAttribute('aria-pressed')).toBe('true');
    expect(speech.cancels).toBeGreaterThan(0);
    await userEvent.keyboard('{Enter}');
    expect(pause.getAttribute('aria-pressed')).toBe('false');
    // Tab enters the radiogroup at the checked speed (1×).
    await userEvent.keyboard('{Tab}');
    expect(host.doc.activeElement?.textContent).toBe('1×');
    await userEvent.keyboard('{ArrowRight}');
    expect(host.doc.activeElement?.textContent).toBe('1.25×');
    expect(host.doc.activeElement?.getAttribute('aria-checked')).toBe('true');
    expect(speech.spoken[speech.spoken.length - 1]).toMatchObject({ text: 'One.', rate: 1.25 });
  });
});
