import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountWidget, nextFrame, type Host } from './helpers.js';
import type { WidgetState } from '../../src/types/index.js';

/** Host CSS deliberately using every pattern the old typography rule broke. */
const HEAD =
  '<style>body{margin:0;font:16px/1.25 Georgia,serif}' +
  '.small{font-size:12px}.box{display:inline-block;line-height:1}' +
  'li,a,span{font-size:1.25em}' +
  '#bar{position:fixed;top:0;left:0;width:200px;height:30px;background:#036}</style>';

const BODY =
  '<header id="bar">Fixed host header</header>' +
  '<main style="padding-top:40px"><p id="para">A host paragraph.</p>' +
  '<ul><li id="li">Item <a id="link" href="#x">link <span id="deep" class="box">deep</span></a></li></ul>' +
  '<span id="small" class="small box">Small print</span>' +
  '<div style="height:3000px"></div></main>';

const SCALED: Partial<WidgetState> = {
  features: { fontSize: true } as WidgetState['features'],
  fontSizeLevel: 1.4,
  lineHeightLevel: 1.5,
  letterSpacingLevel: 0,
  contrastMode: 'off',
};

const PROPS = [
  'font-size',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'font-family',
  'margin-bottom',
  'filter',
  'cursor',
  'zoom',
  'animation-duration',
] as const;

/** Computed styles of <html>, <body> and every host element, for diffing. */
function snapshot(host: Host): string[] {
  const els = [
    host.doc.documentElement,
    host.doc.body,
    ...host.doc.querySelectorAll('main, main *, #bar'),
  ];
  return els.map((el) => {
    const cs = host.win.getComputedStyle(el);
    return `${el.id || el.tagName}: ` + PROPS.map((p) => cs.getPropertyValue(p)).join(' | ');
  });
}

const rect = (host: Host, id: string): DOMRect =>
  host.doc.getElementById(id)!.getBoundingClientRect();

describe('host page with every feature off (PLAT-02)', () => {
  it('stays identical in computed styles after a feature is toggled on and off', async () => {
    const host = await mountWidget({ head: HEAD, body: BODY });
    const before = snapshot(host);
    const panel = await host.openPanel();
    expect(snapshot(host)).toEqual(before);

    // One real panel round trip, then every host-styling setting on and off
    // through the API (fast in all engines).
    const tile = panel.querySelector<HTMLElement>('[data-feature="grayscale"]')!;
    await host.locate(tile).click();
    await host.locate(tile).click();
    const api = host.win.AccessibilityWidget!;
    await api.set('contrastMode', 'dark');
    for (const id of [
      'fontSize',
      'lineHeight',
      'letterSpacing',
      'textSpacing',
      'textAlign',
      'contrast',
      'grayscale',
      'saturation',
      'invertColors',
      'dyslexiaFont',
      'highlightLinks',
      'pauseAnimations',
      'hideImages',
      'bigCursor',
      'focusOutline',
    ]) {
      await api.set(id, true);
      await api.set(id, false);
    }
    await api.set('fontSizeLevel', 1.6);
    await api.set('fontSizeLevel', 1);
    await api.set('saturationLevel', 2);
    await api.set('saturationLevel', 1);
    // Polled: under load Firefox and WebKit can report the <html> filter of
    // an earlier attribute state for a frame or two after the attributes
    // are gone (checked: the attributes were already removed).
    await expect.poll(() => snapshot(host)).toEqual(before);
    const attrs = Array.from(host.doc.documentElement.attributes).map((a) => a.name);
    expect(attrs.filter((n) => n.startsWith('data-aw-'))).toEqual([]);
  });
});

describe('text size via zoom on <body> (PLAT-02)', () => {
  it('scales nested and host-classed text by exactly the level, once', async () => {
    const plain = await mountWidget({ head: HEAD, body: BODY });
    const base = { deep: rect(plain, 'deep').height, small: rect(plain, 'small').height };
    expect(base.small).toBeCloseTo(12, 1);

    const host = await mountWidget({ head: HEAD, body: BODY, state: SCALED });
    expect(host.doc.documentElement.getAttribute('data-aw-font-scale')).toBe('1.4');
    // li > a > span with 1.25em each: 1.4× the unscaled size, not 1.4³×.
    expect(rect(host, 'deep').height / base.deep).toBeCloseTo(1.4, 2);
    // A host class keeps its own size, scaled visually: 12 px → 16.8 px.
    expect(rect(host, 'small').height).toBeCloseTo(16.8, 1);
  });

  it('keeps fixed host headers fixed', async () => {
    const host = await mountWidget({ head: HEAD, body: BODY, state: SCALED });
    host.win.scrollTo(0, 800);
    await nextFrame(host.win);
    expect(host.win.scrollY).toBeGreaterThan(0);
    expect(rect(host, 'bar').top).toBe(0);
  });

  it('keeps the FAB at 48 px and its position math in viewport pixels', async () => {
    const plain = await mountWidget({ head: HEAD, body: BODY });
    const host = await mountWidget({ head: HEAD, body: BODY, state: SCALED });
    const fab = host.fab.getBoundingClientRect();
    expect(fab.width).toBeCloseTo(48, 1);
    expect(fab.height).toBeCloseTo(48, 1);
    const ref = plain.fab.getBoundingClientRect();
    expect(fab.right).toBeCloseTo(ref.right, 1);
    expect(fab.bottom).toBeCloseTo(ref.bottom, 1);

    await host.win.AccessibilityWidget!.setPosition({ x: 100, y: 120 });
    const moved = host.fab.getBoundingClientRect();
    expect(moved.left).toBeCloseTo(100, 1);
    expect(moved.top).toBeCloseTo(120, 1);
  });

  it('opens the panel at the same place and size, and keyboard-moves it in exact steps', async () => {
    const plain = await mountWidget({ head: HEAD, body: BODY });
    const ref = (await plain.openPanel()).getBoundingClientRect();

    const host = await mountWidget({ head: HEAD, body: BODY, state: SCALED });
    const panel = await host.openPanel();
    const r = panel.getBoundingClientRect();
    for (const k of ['left', 'top', 'width', 'height'] as const) {
      expect(r[k], `panel ${k}`).toBeCloseTo(ref[k], 0);
    }
    // Panel text stays at its own 16 px.
    expect(panel.querySelector('.aw-title')!.getBoundingClientRect().height).toBeCloseTo(
      plain.panel()!.querySelector('.aw-title')!.getBoundingClientRect().height,
      0,
    );

    await userEvent.keyboard('{Control>}{Shift>}{ArrowLeft}{/Shift}{/Control}');
    expect(panel.getBoundingClientRect().left).toBeCloseTo(r.left - 20, 0);
  });
});

const px = (host: Host, el: Element, prop: string): number =>
  parseFloat(host.win.getComputedStyle(el).getPropertyValue(prop));

/**
 * Where a script puts an overlay below `#anchor`: appended to <body> at the
 * anchor's getBoundingClientRect(), as Bootstrap tooltips, Popper 2 and
 * Floating UI up to 1.8.0 do. Returns how far it lands from that point.
 */
function overlayOffset(host: Host): { dx: number; dy: number } {
  const { doc, win } = host;
  const r = doc.getElementById('anchor')!.getBoundingClientRect();
  const tip = doc.createElement('div');
  tip.style.cssText =
    `position:absolute;width:20px;height:10px;` +
    `left:${r.left + win.scrollX}px;top:${r.bottom + win.scrollY}px`;
  doc.body.appendChild(tip);
  const t = tip.getBoundingClientRect();
  return { dx: t.left - r.left, dy: t.top - r.bottom };
}

/** A host with a 62.5 % root, text in rem and in px, and a full-width banner. */
const REM_HEAD =
  '<style>html{font-size:62.5%}body{margin:0;font-size:1.6rem}' +
  '#rem{font-size:2rem}#fixed{font-size:12px}#wide{width:100vw;height:10px}</style>';
const REM_BODY =
  '<div id="wide"></div><main style="padding:40px 0 0 120px"><p id="rem">Text in rem</p>' +
  '<p id="fixed">Text in px</p><button id="anchor" type="button">Anchor</button></main>';

describe('text size with textSizeMode rem (PLAT-02)', () => {
  const rem = { textSizeMode: 'rem' as const };

  it('scales the root font size from the page own, not px text', async () => {
    const host = await mountWidget({ head: REM_HEAD, body: REM_BODY, config: rem, state: SCALED });
    const root = host.doc.documentElement;
    expect(root.getAttribute('data-aw-font-mode')).toBe('rem');
    expect(px(host, root, 'font-size')).toBeCloseTo(14, 1);
    expect(px(host, host.doc.getElementById('rem')!, 'font-size')).toBeCloseTo(28, 1);
    expect(px(host, host.doc.getElementById('fixed')!, 'font-size')).toBe(12);
    expect(host.win.getComputedStyle(host.doc.body).zoom).toBe('1');
    // Nothing sized in vw outgrows the viewport, as it does under zoom.
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
    const zoom = await mountWidget({ head: REM_HEAD, body: REM_BODY, state: SCALED });
    const zroot = zoom.doc.documentElement;
    expect(zroot.scrollWidth).toBeGreaterThan(zroot.clientWidth);
  });

  it('puts script-placed overlays where the script means, unlike zoom', async () => {
    const zoom = await mountWidget({ head: REM_HEAD, body: REM_BODY, state: SCALED });
    const off = overlayOffset(zoom);
    // Zoom mode, documented in README footnote 1: off by the factor.
    expect(Math.max(Math.abs(off.dx), Math.abs(off.dy))).toBeGreaterThan(10);

    const host = await mountWidget({ head: REM_HEAD, body: REM_BODY, config: rem, state: SCALED });
    const { dx, dy } = overlayOffset(host);
    expect(Math.abs(dx)).toBeLessThan(0.5);
    expect(Math.abs(dy)).toBeLessThan(0.5);
  });

  it('is applied alike by prepaint script, loader and core, and leaves the widget UI at its size', async () => {
    const plain = await mountWidget({ head: REM_HEAD, body: REM_BODY });
    const ref = (await plain.openPanel()).querySelector('.aw-feat-label')!;
    // Panel text is sized from the panel (13.12px), not from the page's
    // 62.5 % root, which shrank it to 8.2px while it was in rem.
    expect(px(plain, ref, 'font-size')).toBeCloseTo(13.12, 2);
    const fontOf = (h: Host): number => px(h, h.doc.documentElement, 'font-size');

    const early = await mountWidget({
      head: REM_HEAD,
      body: REM_BODY,
      config: rem,
      state: SCALED,
      prepaint: true,
    });
    expect(early.headProbe.attrs).toContain('data-aw-font-mode=rem');
    expect(fontOf(early)).toBeCloseTo(14, 1);

    const host = await mountWidget({ head: REM_HEAD, body: REM_BODY, config: rem });
    expect(fontOf(host)).toBeCloseTo(10, 1);
    const api = host.win.AccessibilityWidget!;
    await api.set('fontSizeLevel', 1.4);
    expect(fontOf(host)).toBeCloseTo(14, 1);
    await api.set('fontSizeLevel', 1.6);
    expect(fontOf(host)).toBeCloseTo(16, 1);

    const panel = await host.openPanel();
    const label = panel.querySelector('.aw-feat-label')!;
    expect(px(host, label, 'font-size')).toBe(px(plain, ref, 'font-size'));
    expect(host.fab.getBoundingClientRect().width).toBeCloseTo(48, 1);

    await api.set('fontSizeLevel', 1);
    expect(fontOf(host)).toBeCloseTo(10, 1);
    expect(host.doc.documentElement.hasAttribute('data-aw-font-mode')).toBe(false);
  });

  it('reads the page root size again once its styles apply, after an early prepaint script or loader', async () => {
    // The host stylesheet comes after the prepaint script or the loader tag
    // in <head>, which therefore read the browser's 16 px.
    const body = `<style>html{font-size:62.5%}</style>${REM_BODY}`;
    for (const embed of [{ prepaint: true }, { loaderInHead: true }]) {
      const host = await mountWidget({ ...embed, body, config: rem, state: SCALED });
      const root = host.doc.documentElement;
      expect(host.headProbe.attrs).toContain('data-aw-font-mode=rem');
      expect(root.style.getPropertyValue('--aw-root-fs')).toBe('10px');
      expect(px(host, root, 'font-size')).toBeCloseTo(14, 1);
    }
  });
});

describe('textSpacing preset (FEAT-08, WCAG 1.4.12)', () => {
  it('sets line, paragraph, letter and word spacing on host text, per element', async () => {
    const host = await mountWidget({ head: HEAD, body: BODY });
    await host.win.AccessibilityWidget!.set('textSpacing', true);
    const para = host.doc.getElementById('para')!;
    expect(px(host, para, 'line-height')).toBeCloseTo(1.5 * 16, 1);
    expect(px(host, para, 'margin-bottom')).toBeCloseTo(2 * 16, 1);
    expect(px(host, para, 'letter-spacing')).toBeCloseTo(0.12 * 16, 2);
    expect(px(host, para, 'word-spacing')).toBeCloseTo(0.16 * 16, 2);
    // Resolved against each element's own font size (li > a > span at
    // 1.25em each = 31.25 px), never inherited as a parent's length.
    const deep = host.doc.getElementById('deep')!;
    expect(px(host, deep, 'font-size')).toBeCloseTo(31.25, 1);
    expect(px(host, deep, 'letter-spacing')).toBeCloseTo(0.12 * 31.25, 2);
    expect(px(host, deep, 'line-height')).toBeCloseTo(1.5 * 31.25, 1);

    // The widget's own panel keeps its spacing.
    const panel = await host.openPanel();
    const label = panel.querySelector('.aw-feat-label')!;
    expect(host.win.getComputedStyle(label).letterSpacing).toBe('normal');
    expect(px(host, label, 'word-spacing')).toBe(0);

    await host.win.AccessibilityWidget!.set('textSpacing', false);
    expect(host.win.getComputedStyle(para).letterSpacing).toBe('normal');
    expect(px(host, para, 'line-height')).toBeCloseTo(1.25 * 16, 1);
  });
});

/** Rendered RGB at the centre of `el`, read from a real screenshot. */
async function pixel(host: Host, el: Element): Promise<[number, number, number]> {
  const b64 = await host.locate(el).screenshot({ save: false });
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const [r, g, b] = ctx.getImageData(img.width >> 1, img.height >> 1, 1, 1).data;
  return [r!, g!, b!];
}

const COLOURS =
  '<div id="white" style="width:40px;height:40px;background:#fff"></div>' +
  '<div id="grey" style="width:40px;height:40px;background:#999"></div>' +
  // A solid red "photo" (#e00000).
  '<img id="photo" alt="" width="40" height="40" src="data:image/svg+xml,' +
  "%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E" +
  "%3Crect width='40' height='40' fill='%23e00000'/%3E%3C/svg%3E\">";

const colour = (
  features: Partial<WidgetState['features']>,
  contrastMode = 'off',
  saturationLevel = 1,
) => ({
  features: features as WidgetState['features'],
  fontSizeLevel: 1,
  lineHeightLevel: 1.5,
  letterSpacingLevel: 0,
  saturationLevel,
  contrastMode: contrastMode as WidgetState['contrastMode'],
});

describe('colour filters (PLAT-03)', () => {
  it('high contrast darkens light grey while white stays white', async () => {
    const host = await mountWidget({ body: COLOURS, state: colour({ contrast: true }, 'high') });
    const grey = await pixel(host, host.doc.getElementById('grey')!);
    const white = await pixel(host, host.doc.getElementById('white')!);
    // #999 = 153 on white: contrast(1.35) used to lighten it to 162.
    expect(grey[0]).toBeLessThan(140);
    expect(white[0]).toBeGreaterThanOrEqual(253);
  });

  it('combines contrast, grayscale and inversion in one chain', async () => {
    const host = await mountWidget({
      body: COLOURS,
      state: colour({ contrast: true, grayscale: true, invertColors: true }, 'high'),
    });
    const filter = host.win.getComputedStyle(host.doc.documentElement).filter;
    expect(filter).toContain('brightness(0.834)');
    expect(filter).toContain('grayscale(1)');
    expect(filter).toContain('invert(1)');
  });

  it('shows media in grayscale, not as a negative, with dark mode plus grayscale', async () => {
    const host = await mountWidget({
      body: COLOURS,
      state: colour({ contrast: true, grayscale: true }, 'dark'),
    });
    const photo = host.doc.getElementById('photo')!;
    await (photo as HTMLImageElement).decode();
    const [r, g, b] = await pixel(host, photo);
    // Grayscale red is dark grey (~48); its negative would be light (~207).
    expect(r).toBeLessThan(100);
    expect(Math.abs(r - g)).toBeLessThan(10);
    expect(Math.abs(r - b)).toBeLessThan(10);
  });

  // FEAT-14: saturation halves or doubles colour as one step of the chain.
  it('lowers and raises saturation, and grayscale still removes all colour', async () => {
    const red = async (features: Partial<WidgetState['features']>, level: number) => {
      const host = await mountWidget({ body: COLOURS, state: colour(features, 'off', level) });
      const photo = host.doc.getElementById('photo') as HTMLImageElement;
      await photo.decode();
      const filter = host.win.getComputedStyle(host.doc.documentElement).filter;
      return { filter, rgb: await pixel(host, photo) };
    };
    // #e00000 at half saturation is about rgb(136, 24, 24).
    const low = await red({ saturation: true }, 0.5);
    expect(low.filter).toContain('saturate(0.5)');
    expect(low.rgb[0] - low.rgb[1], `rgb(${low.rgb})`).toBeLessThan(150);
    expect(low.rgb[1], `rgb(${low.rgb})`).toBeGreaterThan(10);
    const high = await red({ saturation: true }, 2);
    expect(high.filter).toContain('saturate(2)');
    expect(high.rgb[0], `rgb(${high.rgb})`).toBeGreaterThanOrEqual(250);
    const gray = await red({ saturation: true, grayscale: true }, 2);
    expect(Math.abs(gray.rgb[0] - gray.rgb[1]), `rgb(${gray.rgb})`).toBeLessThan(10);
  });

  it('re-inverts media only while the chain inverts', async () => {
    const gray = await mountWidget({ body: COLOURS, state: colour({ grayscale: true }) });
    expect(gray.win.getComputedStyle(gray.doc.getElementById('photo')!).filter).toBe('none');
    const dark = await mountWidget({ body: COLOURS, state: colour({ contrast: true }, 'dark') });
    expect(dark.win.getComputedStyle(dark.doc.getElementById('photo')!).filter).toContain(
      'invert(1)',
    );
    // Red stays red (a negative would be cyan). The two invert + hue-rotate
    // passes clamp saturated channels, so it comes back a little muted.
    const [r, g, b] = await pixel(dark, dark.doc.getElementById('photo')!);
    expect(r - g, `rgb(${r},${g},${b})`).toBeGreaterThan(80);
    expect(r - b, `rgb(${r},${g},${b})`).toBeGreaterThan(80);
  });
});

/** One second of 8-bit mono silence as a WAV object URL in the host window. */
function silentWav(win: Window & typeof globalThis): string {
  const n = 8000;
  const view = new DataView(new ArrayBuffer(44 + n));
  const ascii = (at: number, s: string): void =>
    [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + n, true);
  ascii(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, n, true); // 8 kHz
  view.setUint32(28, n, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  ascii(36, 'data');
  view.setUint32(40, n, true);
  for (let i = 0; i < n; i++) view.setUint8(44 + i, 128);
  return win.URL.createObjectURL(new win.Blob([view.buffer], { type: 'audio/wav' }));
}

describe('pause animations (FEAT-07)', () => {
  it('runs CSS animations to their end state and pauses script, SMIL and media', async () => {
    const host = await mountWidget({
      head:
        '<style>html{scroll-behavior:smooth}' +
        '@keyframes aw-fade{to{opacity:1}}#fade{opacity:0;animation:aw-fade 60s forwards}' +
        '@keyframes aw-spin{to{rotate:360deg}}#spin{animation:aw-spin 2s linear infinite}</style>',
      body:
        '<p id="fade">Fades in</p><p id="spin">Spins</p><p id="waapi">Script</p>' +
        '<svg id="smil" width="20" height="20"><circle cx="10" cy="10" r="5">' +
        '<animate attributeName="r" values="5;9;5" dur="1s" repeatCount="indefinite"/>' +
        '</circle></svg><audio id="audio" loop muted></audio>' +
        '<button id="play" type="button">Play</button>',
    });
    const { doc, win } = host;
    const fade = doc.getElementById('fade')!;
    const spin = doc.getElementById('spin')!;
    const smil = doc.getElementById('smil') as unknown as SVGSVGElement;
    const audio = doc.getElementById('audio') as HTMLAudioElement;
    const script = doc.getElementById('waapi')!.animate([{ opacity: 1 }, { opacity: 0.5 }], {
      duration: 10_000,
      iterations: Infinity,
    });
    audio.src = silentWav(win);
    // Started by a real click (autoplay policy). Playwright's WebKit build
    // for Windows has no media backend (play() rejects with
    // NotSupportedError); media is then checked in the other engines.
    let started: Promise<boolean> = Promise.resolve(false);
    const play = doc.getElementById('play')!;
    play.addEventListener('click', () => {
      started = audio.play().then(
        () => true,
        (e: Error) => e.name !== 'NotSupportedError' && Promise.reject(e),
      );
    });
    await host.locate(play).click();
    const playing = await started;
    expect(Number(win.getComputedStyle(fade).opacity)).toBeLessThan(0.1);

    const api = win.AccessibilityWidget!;
    await api.set('pauseAnimations', true);
    // The fade-in completes (animation:none used to leave it invisible) and
    // the infinite spin ends after one very short iteration.
    await expect.poll(() => Number(win.getComputedStyle(fade).opacity)).toBe(1);
    await expect.poll(() => spin.getAnimations().length).toBe(0);
    expect(win.getComputedStyle(doc.documentElement).scrollBehavior).toBe('auto');
    expect(script.playState).toBe('paused');
    expect(smil.animationsPaused()).toBe(true);
    if (playing) expect(audio.paused).toBe(true);

    await api.set('pauseAnimations', false);
    expect(script.playState).toBe('running');
    expect(smil.animationsPaused()).toBe(false);
    if (playing) await expect.poll(() => audio.paused).toBe(false);
  });

  it('leaves media alone that was not playing', async () => {
    const host = await mountWidget({ body: '<audio id="audio" muted></audio>' });
    const audio = host.doc.getElementById('audio') as HTMLAudioElement;
    audio.src = silentWav(host.win);
    const api = host.win.AccessibilityWidget!;
    await api.set('pauseAnimations', true);
    await api.set('pauseAnimations', false);
    expect(audio.paused).toBe(true);
  });
});

const box = (r: DOMRect): string => [r.left, r.top, r.width, r.height].map(Math.round).join(',');

describe('align text (FEAT-14, WCAG 1.4.8)', () => {
  const ALIGN_BODY =
    '<main style="width:400px"><p id="justified" style="text-align:justify">' +
    'Justified text that runs over several lines so that its words spread out ' +
    'to fill every line but the last one of the paragraph.</p>' +
    '<h1 id="centred" style="text-align:center">Centred</h1>' +
    '<table><tr><td id="cell" style="text-align:right;width:200px">42</td></tr></table></main>';

  it('starts running text at the start of the line, sparing table cells and the panel', async () => {
    const host = await mountWidget({ body: ALIGN_BODY });
    const align = (el: Element): string => host.win.getComputedStyle(el).textAlign;
    const el = (id: string): HTMLElement => host.doc.getElementById(id)!;
    const panel = await host.openPanel();
    const label = panel.querySelector('.aw-feat-label')!;
    const labelAlign = align(label);

    await host.win.AccessibilityWidget!.set('textAlign', true);
    expect(align(el('justified'))).toBe('start');
    expect(align(el('centred'))).toBe('start');
    const text = (e: Element): DOMRect => {
      const r = host.doc.createRange();
      r.selectNodeContents(e);
      return r.getBoundingClientRect();
    };
    expect(text(el('centred')).left).toBeCloseTo(el('centred').getBoundingClientRect().left, 0);
    expect(align(el('cell'))).toBe('right');
    expect(align(label)).toBe(labelAlign);
    // The first line no longer stretches: its last word ends short of the edge.
    const range = host.doc.createRange();
    range.selectNodeContents(el('justified'));
    const first = range.getClientRects()[0]!;
    expect(first.right).toBeLessThan(el('justified').getBoundingClientRect().right - 2);

    await host.win.AccessibilityWidget!.set('textAlign', false);
    expect(align(el('justified'))).toBe('justify');
  });

  it('aligns to the right on a right-to-left page', async () => {
    const host = await mountWidget({
      body: ALIGN_BODY,
      lang: 'ar',
      dir: 'rtl',
      state: { features: { textAlign: true } as WidgetState['features'] },
    });
    const h1 = host.doc.getElementById('centred')!;
    const range = host.doc.createRange();
    range.selectNodeContents(h1);
    expect(range.getBoundingClientRect().right).toBeCloseTo(h1.getBoundingClientRect().right, 0);
  });

  // WCAG 2.4.6: the label names the edge the text goes to, which follows
  // the page's direction, not the panel language's.
  it('names the edge of the page direction in label and icon, whatever the panel language', async () => {
    const tileOf = async (host: Host): Promise<[string | null, string]> => {
      const tile = (await host.openPanel()).querySelector('[data-feature="textAlign"]')!;
      const svg = tile.querySelector('.aw-feat-icon svg')!;
      return [
        tile.querySelector('.aw-feat-label')!.textContent,
        host.win.getComputedStyle(svg).transform,
      ];
    };
    const he = await mountWidget({ lang: 'he', dir: 'rtl', config: { locale: 'en' } });
    expect(await tileOf(he)).toEqual(['Align text right', 'matrix(-1, 0, 0, 1, 0, 0)']);
    const de = await mountWidget({ lang: 'de', config: { locale: 'ar' } });
    expect(await tileOf(de)).toEqual(['محاذاة النص لليسار', 'none']);
  });
});

const RED =
  'data:image/svg+xml,' +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><rect width='40' height='40' fill='#e00000'/></svg>",
  );

describe('hide images (FEAT-14)', () => {
  it('hides content and background images, keeping layout, text alternatives and the widget UI', async () => {
    const host = await mountWidget({
      head: `<style>body{background:#fff}#bg{width:40px;height:40px;background:#fff url("${RED}")}</style>`,
      body:
        `<main><img id="photo" alt="A red square" width="40" height="40" src="${RED}">` +
        `<picture><img id="pic" alt="Red" width="40" height="40" src="${RED}"></picture>` +
        '<svg id="chart" role="img" aria-label="Chart" width="20" height="20"><rect width="20" height="20"/></svg>' +
        '<svg id="icon" aria-hidden="true" width="20" height="20"><rect width="20" height="20"/></svg>' +
        '<div id="bg"></div></main>',
    });
    const { doc, win } = host;
    const el = (id: string): HTMLElement => doc.getElementById(id)!;
    const css = (id: string): CSSStyleDeclaration => win.getComputedStyle(el(id));
    const photo = el('photo') as HTMLImageElement;
    await photo.decode();
    const before = box(photo.getBoundingClientRect());

    await win.AccessibilityWidget!.set('hideImages', true);
    for (const id of ['photo', 'pic', 'chart']) expect(css(id).opacity, id).toBe('0');
    // A decorative inline icon is no content image.
    expect(css('icon').opacity).toBe('1');
    expect(css('bg').backgroundImage).toBe('none');
    expect(css('bg').backgroundColor).toBe('rgb(255, 255, 255)');
    const [r, g, b] = await pixel(host, photo);
    expect(Math.min(r, g, b), `rgb(${r},${g},${b})`).toBeGreaterThan(240);
    // Layout and text alternative stay: transparent, not removed.
    expect(box(photo.getBoundingClientRect())).toBe(before);
    expect(css('photo').visibility).toBe('visible');
    expect(photo.alt).toBe('A red square');

    const panel = await host.openPanel();
    for (const svg of [host.fab.querySelector('svg')!, ...panel.querySelectorAll('svg')]) {
      expect(win.getComputedStyle(svg).opacity).toBe('1');
    }

    await win.AccessibilityWidget!.set('hideImages', false);
    expect(css('photo').opacity).toBe('1');
    expect(css('bg').backgroundImage).toContain('url(');
  });
});

describe('readable font (FEAT-13)', () => {
  it('switches host text and form fields but spares icon fonts and code', async () => {
    const host = await mountWidget({
      head:
        '<style>body{font-family:Georgia,serif}.fa{font-family:FontAwesome}' +
        '.material-icons{font-family:"Material Icons"}.glyph{font-family:Glyphs}' +
        '.star{font-family:Stars}</style>',
      body:
        '<main><p id="text">Readable <span id="inline">text</span></p>' +
        '<input id="field" value="Field"><span id="fa" class="fa fa-home">x</span>' +
        '<span id="material" class="material-icons">home</span>' +
        '<span id="glyph" class="glyph"></span>' +
        '<span id="hidden" class="star" aria-hidden="true">*</span>' +
        '<pre id="pre"><span id="token">const</span></pre></main>',
      state: { features: { dyslexiaFont: true } as WidgetState['features'] },
    });
    const family = (id: string): string =>
      host.win.getComputedStyle(host.doc.getElementById(id)!).fontFamily;
    for (const id of ['text', 'inline', 'field']) {
      expect(family(id), id).toMatch(/^"?Atkinson Hyperlegible"?, Verdana, Tahoma, sans-serif$/);
    }
    expect(family('fa')).toBe('FontAwesome');
    expect(family('material')).toMatch(/^"?Material Icons"?$/);
    expect(family('glyph')).toBe('Glyphs');
    expect(family('hidden')).toBe('Stars');
    expect(family('token')).toBe(family('pre'));
    expect(family('pre')).toMatch(/monospace/);
  });
});

describe('big cursor (V2-04)', () => {
  it('shows a big arrow, a big hand on links and buttons and a big I-beam on fields', async () => {
    const host = await mountWidget({
      head: '<style>.btn{cursor:pointer}</style>',
      body:
        '<main><p id="text">Text</p><a id="link" href="#x">Link <span id="inner">inner</span></a>' +
        '<button id="button" type="button">Button</button><input id="field">' +
        '<input id="check" type="checkbox"><textarea id="area"></textarea>' +
        '<div contenteditable="true"><b id="editable">Edit</b></div></main>',
      state: { features: { bigCursor: true } as WidgetState['features'] },
    });
    const cursor = (id: string): string =>
      host.win.getComputedStyle(host.doc.getElementById(id)!).cursor;
    const expected: Record<string, string> = {
      text: 'auto',
      link: 'pointer',
      inner: 'pointer',
      button: 'pointer',
      check: 'pointer',
      field: 'text',
      area: 'text',
      editable: 'text',
    };
    const urls = new Set<string>();
    for (const [id, fallback] of Object.entries(expected)) {
      const value = cursor(id);
      expect(value, id).toMatch(new RegExp(`^url\\(.+\\) \\d+ \\d+, ${fallback}$`));
      urls.add(/url\("(.+)"\)/.exec(value)![1]!);
    }
    // Three distinct cursor images, each a valid 48 px SVG.
    expect(urls.size).toBe(3);
    for (const url of urls) {
      const img = new Image();
      img.src = url;
      await img.decode();
      expect(img.naturalWidth).toBe(48);
    }
  });
});

describe('reading aids under text zoom (PLAT-02)', () => {
  it('keeps the reading guide on the pointer and at its own size', async () => {
    const body =
      '<main><p id="upper" style="margin-top:120px">Upper</p>' +
      '<p id="lower" style="margin-top:200px">Lower</p></main>';
    const plain = await mountWidget({ body });
    await plain.win.AccessibilityWidget!.set('readingGuide', true);
    const host = await mountWidget({ body, state: SCALED });
    await host.win.AccessibilityWidget!.set('readingGuide', true);
    const guide = host.doc.querySelector<HTMLElement>('.aw-reading-guide')!;
    await expect
      .poll(() => host.win.getComputedStyle(guide).position, { timeout: 10_000 })
      .toBe('fixed');
    const ref = plain.doc.querySelector('.aw-reading-guide')!.getBoundingClientRect();

    for (const id of ['upper', 'lower']) {
      const target = host.doc.getElementById(id)!.getBoundingClientRect();
      const y = target.top + target.height / 2;
      await host.locate(host.doc.getElementById(id)!).hover();
      await expect
        .poll(() => {
          const r = guide.getBoundingClientRect();
          return Math.abs(r.top + r.height / 2 - y);
        })
        .toBeLessThanOrEqual(3);
      expect(guide.getBoundingClientRect().height).toBeCloseTo(ref.height, 0);
      expect(guide.getBoundingClientRect().width).toBeCloseTo(ref.width, 0);
    }
  });
});
