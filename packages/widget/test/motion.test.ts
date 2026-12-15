/**
 * FEAT-07: "pause animations" pauses what CSS cannot stop and resumes exactly
 * that. jsdom has no Web Animations, SMIL or media playback, so those APIs are
 * stubbed here; the browser project runs them for real.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { motionApply } from '../src/features/motion.js';

interface FakeAnimation {
  playState: string;
  pause: () => void;
  play: () => void;
  animationName?: string;
}

function fakeAnimation(playState: string, extra: Partial<FakeAnimation> = {}): FakeAnimation {
  const a: FakeAnimation = {
    playState,
    pause: vi.fn(() => (a.playState = 'paused')),
    play: vi.fn(() => (a.playState = 'running')),
    ...extra,
  };
  return a;
}

function smilSvg(): SVGSVGElement & { paused: boolean } {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg') as SVGSVGElement & { paused: boolean };
  const animate = document.createElementNS(ns, 'animate');
  svg.appendChild(document.createElementNS(ns, 'circle')).appendChild(animate);
  svg.paused = false;
  svg.animationsPaused = () => svg.paused;
  svg.pauseAnimations = vi.fn(() => (svg.paused = true));
  svg.unpauseAnimations = vi.fn(() => (svg.paused = false));
  document.body.appendChild(svg);
  return svg;
}

function media(tag: 'video' | 'audio', playing: boolean): HTMLMediaElement {
  const el = document.createElement(tag);
  let paused = !playing;
  Object.defineProperty(el, 'paused', { get: () => paused });
  el.pause = vi.fn(() => (paused = true));
  el.play = vi.fn(() => {
    paused = false;
    return Promise.resolve();
  });
  document.body.appendChild(el);
  return el;
}

describe('motionApply', () => {
  let animations: FakeAnimation[] = [];

  beforeEach(() => {
    animations = [];
    document.getAnimations = (() => animations) as unknown as Document['getAnimations'];
  });

  afterEach(() => {
    motionApply(false);
    Reflect.deleteProperty(document, 'getAnimations');
    document.body.replaceChildren();
  });

  it('pauses running script animations, SMIL and playing media, then resumes exactly those', () => {
    const running = fakeAnimation('running');
    const idle = fakeAnimation('paused');
    // CSS animations finish through the critical-CSS duration reset instead.
    const css = fakeAnimation('running', { animationName: 'spin' });
    animations.push(running, idle, css);
    const svg = smilSvg();
    const video = media('video', true);
    const stopped = media('audio', false);

    motionApply(true);
    expect(running.pause).toHaveBeenCalledOnce();
    expect(idle.pause).not.toHaveBeenCalled();
    expect(css.pause).not.toHaveBeenCalled();
    expect(svg.pauseAnimations).toHaveBeenCalledOnce();
    expect(video.pause).toHaveBeenCalledOnce();
    expect(stopped.pause).not.toHaveBeenCalled();

    // Applying the same state again (any other toggle) changes nothing.
    motionApply(true);
    expect(running.pause).toHaveBeenCalledOnce();

    motionApply(false);
    expect(running.play).toHaveBeenCalledOnce();
    expect(idle.play).not.toHaveBeenCalled();
    expect(svg.unpauseAnimations).toHaveBeenCalledOnce();
    expect(video.play).toHaveBeenCalledOnce();
    expect(stopped.play).not.toHaveBeenCalled();
  });

  it('does not resume what was restarted or finished in the meantime', () => {
    const anim = fakeAnimation('running');
    animations.push(anim);
    const video = media('video', true);
    motionApply(true);
    anim.playState = 'finished';
    void video.play();
    motionApply(false);
    expect(anim.play).not.toHaveBeenCalled();
    expect(video.play).toHaveBeenCalledOnce();
  });

  it('works without the Web Animations API', () => {
    Reflect.deleteProperty(document, 'getAnimations');
    const getAnimations = (Document.prototype as { getAnimations?: unknown }).getAnimations;
    expect(getAnimations).toBeUndefined();
    const video = media('video', true);
    motionApply(true);
    expect(video.pause).toHaveBeenCalledOnce();
  });
});
