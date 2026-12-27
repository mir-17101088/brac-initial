/*
 * The in-house motion helper (DESIGN-SPEC §10.5): the gate, the boot-time fold check, an
 * IntersectionObserver one-shot and eased keyframes for WAAPI. Only transform and opacity
 * animate; under html.lite nothing does, under html.rm (or the media query) nothing moves.
 */

export type MotionMode = 'full' | 'reduced' | 'lite';

/** The motion gate set before first paint by the boot script (html.lite, html.rm). */
export function motionMode(): MotionMode {
  if (typeof document === 'undefined') return 'lite';
  const c = document.documentElement.classList;
  if (c.contains('lite')) return 'lite';
  if (c.contains('rm')) return 'reduced';
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'reduced';
  }
  return 'full';
}

/**
 * True when the element starts below the viewport, so it may take a hidden start state and
 * animate in on arrival. Anything already visible renders at rest (§10.5 "one entrance").
 */
export function belowFold(el: Element): boolean {
  return el.getBoundingClientRect().top >= window.innerHeight;
}

/** Calls `cb` once, the first time `el` is `threshold` visible. Returns a cleanup. */
export function onFirstEnter(el: Element, threshold: number, cb: () => void): () => void {
  if (typeof IntersectionObserver !== 'function') {
    cb();
    return () => undefined;
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        cb();
      }
    },
    { threshold },
  );
  io.observe(el);
  return () => io.disconnect();
}

/** WAAPI is complete on Chromium 84; jsdom and very old engines have no `animate`. */
export function canAnimate(el: Element): boolean {
  return typeof (el as HTMLElement).animate === 'function';
}

/** A CSS cubic-bezier(x1, y1, x2, y2) as a function of time 0..1 (Newton + bisection). */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sy = (u: number) => ((ay * u + by) * u + cy) * u;
  const dx = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let u = t;
    for (let i = 0; i < 8; i++) {
      const err = sx(u) - t;
      if (Math.abs(err) < 1e-5) return sy(u);
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      u -= err / d;
    }
    let lo = 0;
    let hi = 1;
    u = t;
    for (let i = 0; i < 24; i++) {
      const x = sx(u);
      if (Math.abs(x - t) < 1e-5) break;
      if (x < t) lo = u;
      else hi = u;
      u = (lo + hi) / 2;
    }
    return sy(u);
  };
}

/** `standard` (§10.5): most moves, including the route fill. */
export const easeStandard = cubicBezier(0.2, 0, 0, 1);

/** [offset, progress] pairs of an easing, for WAAPI keyframes run with `easing: 'linear'`. */
export function easedSteps(ease: (t: number) => number, steps = 16): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) out.push([i / steps, ease(i / steps)]);
  return out;
}
