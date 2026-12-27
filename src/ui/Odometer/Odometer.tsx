import { useLayoutEffect, useRef } from 'react';
import { delayMs, durationMs, easing } from '../../styles/tokens.ts';
import { cx } from '../cx.ts';
import { belowFold, canAnimate, motionMode, onFirstEnter } from '../motion.ts';
import styles from './Odometer.module.css';

const BN = '০১২৩৪৫৬৭৮৯';
const LATIN = '0123456789';

/** The digit's value and its script's column, or null for any other character. */
function digitOf(ch: string): { k: number; column: string } | null {
  const b = BN.indexOf(ch);
  if (b >= 0) return { k: b, column: BN };
  const l = LATIN.indexOf(ch);
  if (l >= 0) return { k: l, column: LATIN };
  return null;
}

const SEEN_PREFIX = 'bd.odo.';

function seen(key: string): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_PREFIX + key) === '1';
  } catch {
    return false;
  }
}

function markSeen(key: string): void {
  try {
    window.sessionStorage.setItem(SEEN_PREFIX + key, '1');
  } catch {
    // Private mode or storage off: it rolls again next time, which is harmless.
  }
}

export interface OdometerProps {
  /**
   * The figure as it should read, formatted in the UI language ("৩৫টি", "1,129"): digits
   * (Bangla or Latin) roll in their own windows; every other character stays still.
   */
  text: string;
  /**
   * Rolls once per key per session ("district:46"); later views show the value at rest.
   * Omit to roll on every first view.
   */
  sessionKey?: string | undefined;
  className?: string | undefined;
}

/**
 * The district odometer (DESIGN-SPEC §10.5, §10.4 digits): each digit sits in an
 * `overflow:hidden` 1.1em window sized by a hidden copy of its final digit (so narrow digits
 * leave no gap) and holding a ০-৯ column at `translateY(-k × 1.1em)`. It rolls from ০ over
 * 700ms `enter`, +60ms per digit, on the first view per session. The real value is in the
 * DOM as `.vh` text; the rolling copy is `aria-hidden`. Reduced motion: the value at rest, no
 * roll. Lite: plain text, no columns rendered.
 */
export function Odometer({ text, sessionKey, className }: OdometerProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const lite = motionMode() === 'lite';

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || motionMode() !== 'full' || !canAnimate(root)) return;
    if (sessionKey !== undefined && seen(sessionKey)) return;
    const columns = Array.from(root.querySelectorAll<HTMLElement>('[data-k]'));
    if (columns.length === 0) return;
    const running: Animation[] = [];
    const roll = () => {
      root.removeAttribute('data-armed');
      if (sessionKey !== undefined) markSeen(sessionKey);
      columns.forEach((col, i) => {
        running.push(
          col.animate([{ transform: 'translateY(0)' }, { transform: col.style.transform }], {
            duration: durationMs.odometer,
            delay: i * delayMs['odometer-digit'],
            easing: easing.enter,
            fill: 'backwards',
          }),
        );
      });
    };
    if (!belowFold(root)) {
      roll();
      return () => running.forEach((a) => a.cancel());
    }
    root.setAttribute('data-armed', '');
    const stop = onFirstEnter(root, 0, roll);
    return () => {
      stop();
      running.forEach((a) => a.cancel());
      root.removeAttribute('data-armed');
    };
  }, [text, sessionKey]);

  if (lite) return <span className={cx(styles.odo, className)}>{text}</span>;

  return (
    <span ref={rootRef} className={cx(styles.odo, className)}>
      <span className="vh">{text}</span>
      <span aria-hidden="true">
        {Array.from(text).map((ch, i) => {
          const d = digitOf(ch);
          if (!d) return <span key={i}>{ch}</span>;
          return (
            <span key={i} className={styles.window}>
              <span className={styles.final}>{ch}</span>
              <span
                data-k={d.k}
                className={styles.column}
                style={{ transform: `translateY(${-(11 * d.k) / 10}em)` }}
              >
                {Array.from(d.column, (c) => (
                  <span key={c} className={styles.digit}>
                    {c}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
