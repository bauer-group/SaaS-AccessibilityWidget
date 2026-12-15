/**
 * "Pause animations", the part CSS cannot do (FEAT-07). The critical CSS
 * shortens CSS animations and transitions to .001 ms so they jump to their
 * end state; this pauses script-driven Web Animations, SVG SMIL animations and
 * playing <video> / <audio>. It remembers exactly what it paused and resumes
 * only those — and only if they are still paused — when the feature is
 * turned off. Animated GIFs cannot be paused from script and keep playing.
 */
let resumers: (() => void)[] | null = null;

export function motionApply(on: boolean): void {
  if (on && !resumers) {
    const list: (() => void)[] = (resumers = []);
    // getAnimations() flushes styles, so CSS animations already run at the
    // shortened duration; they are left to finish. Not in jsdom.
    for (const a of document.getAnimations ? document.getAnimations() : []) {
      if (a.playState !== 'running' || 'animationName' in a || 'transitionProperty' in a) continue;
      a.pause();
      list.push(() => a.playState === 'paused' && a.play());
    }
    for (const el of document.querySelectorAll('animate,animateMotion,animateTransform,set')) {
      const svg = (el as SVGElement).ownerSVGElement;
      if (!svg || !svg.pauseAnimations || svg.animationsPaused()) continue;
      svg.pauseAnimations();
      list.push(() => svg.animationsPaused() && svg.unpauseAnimations());
    }
    for (const media of document.querySelectorAll<HTMLMediaElement>('video,audio')) {
      if (media.paused) continue;
      media.pause();
      list.push(() => {
        // play() rejects e.g. when the source is gone; nothing to do then.
        if (media.paused) media.play().catch(() => undefined);
      });
    }
  } else if (!on && resumers) {
    for (const resume of resumers) resume();
    resumers = null;
  }
}
