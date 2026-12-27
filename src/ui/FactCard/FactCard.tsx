import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import type { ChapterKey } from '../../styles/tokens.ts';
import { cx } from '../cx.ts';
import styles from './FactCard.module.css';

export interface Fact {
  /** Stable key (defaults to the index). */
  id?: string;
  /** "আয়তন", "জনসংখ্যা". */
  label: ReactNode;
  /** The formatted figure ("১,১১৯ বর্গ কিমি"). */
  value: ReactNode;
  /** Source or note, meta size. */
  detail?: ReactNode;
  className?: string | undefined;
}

export interface FactCardProps extends Omit<ComponentPropsWithoutRef<'dl'>, 'children'> {
  facts: readonly Fact[];
  /** The rule and figure colour (`chapter-<key>-ink`). Default the district chapter. */
  chapter?: ChapterKey;
}

const INK: Record<ChapterKey, string | undefined> = {
  district: styles.cDistrict,
  brac: styles.cBrac,
  context: styles.cContext,
  visit: styles.cVisit,
  you: styles.cYou,
};

/**
 * FactCard, the intro facts (DESIGN-SPEC §4.49, §10.6): a `dl` in two columns (an odd last
 * fact spans both, BV-21), each fact under a 3px rule in `chapter-district-ink`, the value
 * in the `figure` role in the same ink, the label 18/600 8px below, an optional meta
 * detail. The `dt` comes first in the DOM; the value shows on top.
 */
export function FactCard({ facts, chapter = 'district', className, ...rest }: FactCardProps) {
  return (
    <dl {...rest} className={cx(styles.grid, INK[chapter], className)}>
      {facts.map((f, i) => (
        <div key={f.id ?? i} className={cx(styles.fact, f.className)}>
          <dt className={styles.label}>{f.label}</dt>
          <dd className={styles.value}>{f.value}</dd>
          {f.detail !== undefined && f.detail !== null ? (
            <dd className={styles.detail}>{f.detail}</dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
