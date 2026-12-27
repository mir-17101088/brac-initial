import { useLayoutEffect, useRef, type MouseEvent } from 'react';
import { useLang } from '../../i18n/index.ts';
import { formatNumber } from '../../lib/format/index.ts';
import { durationMs, springs, type ChapterKey } from '../../styles/tokens.ts';
import { cx } from '../cx.ts';
import { canAnimate, motionMode } from '../motion.ts';
import { RouteBar } from '../RouteBar/index.ts';
import { t } from '../strings/content.ts';
import styles from './ChapterBar.module.css';

export interface ChapterBarItem {
  key: ChapterKey;
  /** The chapter's name ("জেলা পরিচিতি"). */
  label: string;
  /** Usually the door's anchor ("#ch2"). */
  href: string;
}

export interface ChapterBarProps {
  /**
   * The chapters that have content, in order (1-5). Empty chapters are left out by the
   * feature, so the rest renumber by position (DESIGN-SPEC §4.5).
   */
  chapters: readonly ChapterBarItem[];
  /** 0-based index of the active chapter (IO on doors and sections, owned by the feature). */
  active: number;
  /**
   * Called on a tap, before the default jump. For an in-page `#id` href the bar then
   * scrolls to the target (smooth; instant under reduced motion and Lite) and focuses its
   * h2, unless `event.preventDefault()` was called.
   */
  onSelect?: ((index: number, event: MouseEvent<HTMLAnchorElement>) => void) | undefined;
  className?: string | undefined;
}

const FIELD: Record<ChapterKey, string | undefined> = {
  district: styles.fDistrict,
  brac: styles.fBrac,
  context: styles.fContext,
  visit: styles.fVisit,
  you: styles.fYou,
};

const FOCUSABLE = 'a[href],button,input,select,textarea,[tabindex]';

/** Scrolls to an in-page chapter and moves focus to its heading (§4.5). */
function jumpTo(href: string): boolean {
  if (!href.startsWith('#') || href.length < 2) return false;
  const target = document.getElementById(decodeURIComponent(href.slice(1)));
  if (!target) return false;
  const heading = /^H[1-6]$/.test(target.tagName) ? target : target.querySelector('h2');
  const focusEl = heading ?? target;
  if (!focusEl.matches(FOCUSABLE)) focusEl.setAttribute('tabindex', '-1');
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({
      behavior: motionMode() === 'full' ? 'smooth' : 'auto',
      block: 'start',
    });
  }
  focusEl.focus({ preventScroll: true });
  return true;
}

/**
 * ChapterBar (DESIGN-SPEC §4.5, Jatra §10.6): `<nav aria-label="অধ্যায়">` sticky under the
 * header. Mobile: the active chapter is a full item (12px square + name, `aria-current`),
 * the others collapse to 44×56 squares with their numeral (`aria-label="অধ্যায় ২: …"`);
 * desktop shows every name. One 3px ink indicator sits 4px above the route bar and glides
 * (FLIP on the `indicator` spring; jumps with a 120ms fade under reduced motion; jumps in
 * Lite). The route bar fills to the active chapter (N segments, Decision 9).
 */
export function ChapterBar({ chapters, active, onSelect, className }: ChapterBarProps) {
  const lang = useLang();
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const lastBox = useRef<{ left: number; width: number } | null>(null);
  const lastActive = useRef(active);
  const current = Math.min(Math.max(active, 0), Math.max(chapters.length - 1, 0));

  useLayoutEffect(() => {
    const el = indicatorRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const from = lastBox.current;
    const moved = lastActive.current !== current;
    lastBox.current = { left: box.left, width: box.width };
    lastActive.current = current;
    if (!moved || !from || !canAnimate(el)) return;
    const mode = motionMode();
    if (mode === 'lite') return;
    if (mode === 'reduced') {
      const fade = el.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: durationMs['reduced-crossfade'],
      });
      return () => fade.cancel();
    }
    if (!box.width) return;
    const dx = from.left - box.left;
    const sx = from.width / box.width;
    const glide = el.animate(
      springs.indicator.keyframes.map(([offset, k]) => ({
        offset,
        transform: `translateX(${dx * (1 - k)}px) scaleX(${sx + (1 - sx) * k})`,
      })),
      { duration: springs.indicator.durationMs, easing: 'linear' },
    );
    return () => glide.cancel();
  }, [current]);

  if (chapters.length === 0) return null;

  return (
    <nav aria-label={t('chapterBar.label')} className={cx(styles.bar, className)}>
      <ol className={styles.list}>
        {chapters.map((c, i) => {
          const on = i === current;
          return (
            <li key={c.key} className={cx(styles.item, on ? styles.itemOn : styles.itemOff)}>
              <a
                href={c.href}
                aria-current={on ? 'true' : undefined}
                aria-label={on ? undefined : t('chapterBar.item', { n: i + 1, name: c.label })}
                className={cx(styles.link, 'inset', !on && 'tap')}
                onClick={(e) => {
                  onSelect?.(i, e);
                  if (!e.defaultPrevented && jumpTo(c.href)) e.preventDefault();
                }}
              >
                <span aria-hidden="true" className={cx(styles.square, FIELD[c.key])}>
                  {on ? null : <span className={styles.numeral}>{formatNumber(i + 1, lang)}</span>}
                </span>
                <span className={styles.name}>{c.label}</span>
              </a>
              {on ? (
                <span ref={indicatorRef} aria-hidden="true" className={styles.indicator} />
              ) : null}
            </li>
          );
        })}
      </ol>
      <RouteBar chapters={chapters.map((c) => c.key)} filled={current + 1} />
    </nav>
  );
}
