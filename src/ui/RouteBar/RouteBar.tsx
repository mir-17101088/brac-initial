import { useLayoutEffect, useRef } from 'react';
import { durationMs, type ChapterKey } from '../../styles/tokens.ts';
import { cx } from '../cx.ts';
import { canAnimate, easeStandard, easedSteps, motionMode } from '../motion.ts';
import styles from './RouteBar.module.css';

export interface RouteBarProps {
  /** The page's chapters in order (1-5): one hard-stop segment each, in its colour. */
  chapters: readonly ChapterKey[];
  /** Segments filled from the left (the active chapter's position, 1-based). */
  filled: number;
  className?: string | undefined;
}

const SEGMENT: Record<ChapterKey, string | undefined> = {
  district: styles.sDistrict,
  brac: styles.sBrac,
  context: styles.sContext,
  visit: styles.sVisit,
  you: styles.sYou,
};

/** p floored at 0.001 so the counter-scale 1/p never divides by zero (Decision 9). */
export function routeProgress(filled: number, count: number): number {
  if (count <= 0) return 0.001;
  return Math.min(1, Math.max(0.001, filled / count));
}

/**
 * The route bar (DESIGN-SPEC §10.4 Decision 9, §10.5 route fill): a 4px track
 * (`surface-muted`) holding a clip layer at `scaleX(p)` and, inside it, the segment layer at
 * `scaleX(1/p)`, so the hard stops stay at fixed 1/N steps of the whole bar and the clip
 * only reveals them. Fills over 360ms `standard` on one WAAPI timeline (inner = 1/outer at
 * every keyframe); instant under reduced motion and Lite. Decorative: the chapter bar's
 * `aria-current` carries the state.
 *
 * The segments are N flex children in the chapter colours rather than `--gradient-route`
 * (fixed at five 20% stops), so a district with 4 or fewer chapters stays correct.
 */
export function RouteBar({ chapters, filled, className }: RouteBarProps) {
  const p = routeProgress(filled, chapters.length);
  const clipRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const last = useRef(p);

  useLayoutEffect(() => {
    const from = last.current;
    last.current = p;
    const clip = clipRef.current;
    const inner = innerRef.current;
    if (from === p || !clip || !inner || motionMode() !== 'full' || !canAnimate(clip)) return;
    const steps = easedSteps(easeStandard, 16);
    const at = (e: number) => from + (p - from) * e;
    const opts: KeyframeAnimationOptions = { duration: durationMs['route-fill'], easing: 'linear' };
    const a = clip.animate(
      steps.map(([offset, e]) => ({ offset, transform: `scaleX(${at(e)})` })),
      opts,
    );
    const b = inner.animate(
      steps.map(([offset, e]) => ({ offset, transform: `scaleX(${1 / at(e)})` })),
      opts,
    );
    return () => {
      a.cancel();
      b.cancel();
    };
  }, [p]);

  return (
    <span aria-hidden="true" className={cx(styles.track, className)}>
      <span ref={clipRef} className={styles.clip} style={{ transform: `scaleX(${p})` }}>
        <span ref={innerRef} className={styles.inner} style={{ transform: `scaleX(${1 / p})` }}>
          {chapters.map((k) => (
            <span key={k} className={cx(styles.segment, SEGMENT[k])} />
          ))}
        </span>
      </span>
    </span>
  );
}
