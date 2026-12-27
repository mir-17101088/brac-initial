import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { formatNumber } from '../../lib/format/index.ts';
import { stagger, type ChapterKey } from '../../styles/tokens.ts';
import { cx } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import { belowFold, motionMode, onFirstEnter } from '../motion.ts';
import { t } from '../strings/content.ts';
import styles from './ChapterOpener.module.css';

export interface DoorIndexItem {
  /** The on-page section heading, verbatim ("সংক্ষেপে জেলার কথা"). */
  label: string;
  /** "#intro". */
  href: string;
}

export interface ChapterOpenerProps {
  chapter: ChapterKey;
  /** The chapter's position after empty chapters are dropped (1-based). */
  number: number;
  title: string;
  /** The section id ("ch2"); the h2 gets `${id}-title`. */
  id: string;
  /** Only the non-empty sections of the chapter. */
  index?: readonly DoorIndexItem[] | undefined;
  /** The chapter's content, after the door (desktop: the 7/12 column). */
  children?: ReactNode;
  className?: string | undefined;
}

const FIELD: Record<ChapterKey, string | undefined> = {
  district: styles.fDistrict,
  brac: styles.fBrac,
  context: styles.fContext,
  visit: styles.fVisit,
  you: styles.fYou,
};

/** Door IO threshold (§10.5). */
const DOOR_THRESHOLD = 0.35;

/**
 * ChapterOpener, the chapter door (DESIGN-SPEC §4.7, Jatra §10.6, §10.5): a section opened
 * by a full-bleed field in the chapter colour (a `::before` layer with the door gradient,
 * field → deep from 55%), the numeral box, the `door` title (h2 with a hidden "অধ্যায় ২:"
 * prefix, focus target of the chapter bar) and the anchor index of the chapter's sections.
 *
 * Motion: a door that starts below the fold takes a hidden start state and, on its first
 * entry (IO .35), wipes up (360ms), its title rises (+80ms) and the rows stagger in (+160ms,
 * 40ms apart). Under reduced motion the field is present and the text fades in 120ms; in
 * Lite, or when the door is already in view at mount, everything renders at rest.
 */
export function ChapterOpener({
  chapter,
  number,
  title,
  id,
  index = [],
  children,
  className,
}: ChapterOpenerProps) {
  const lang = useLang();
  const doorRef = useRef<HTMLDivElement>(null);
  const titleId = `${id}-title`;

  useLayoutEffect(() => {
    const door = doorRef.current;
    if (!door) return;
    const mode = motionMode();
    if (mode === 'lite' || !belowFold(door)) return;
    door.setAttribute('data-door', mode === 'full' ? 'armed' : 'armed-rm');
    const stop = onFirstEnter(door, DOOR_THRESHOLD, () => door.setAttribute('data-door', 'open'));
    return () => {
      stop();
      door.removeAttribute('data-door');
    };
  }, []);

  return (
    <section id={id} aria-labelledby={titleId} className={cx(styles.chapter, className)}>
      <div ref={doorRef} className={cx(styles.door, FIELD[chapter])}>
        <div className={styles.head}>
          <span aria-hidden="true" className={styles.box}>
            {formatNumber(number, lang)}
          </span>
          <h2 id={titleId} tabIndex={-1} className={styles.title}>
            <span className="vh">{t('door.prefix', { n: number })}</span> {title}
          </h2>
        </div>
        {index.length > 0 ? (
          <ul className={styles.index}>
            {index.map((item, i) => (
              <li
                key={item.href}
                className={styles.row}
                style={{ '--i': Math.min(i, stagger.maxItems - 1) } as CSSProperties}
              >
                <a href={item.href} className={cx(styles.link, 'tap')}>
                  <span>{item.label}</span>
                  <Glyph name="arrow-d" size={20} className={styles.arrow} />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {children !== undefined && children !== null ? (
        <div className={styles.content}>{children}</div>
      ) : null}
    </section>
  );
}
