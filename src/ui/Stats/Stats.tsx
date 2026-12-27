import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cx } from '../cx.ts';
import styles from './Stats.module.css';

export interface StatItem {
  /** Stable key (defaults to the index). */
  id?: string;
  /** "উপজেলা", "ব্র্যাক শাখা". */
  label: ReactNode;
  /** The formatted figure ("৫টি", "~৩,০২৯") or an Odometer. */
  value: ReactNode;
  /** BRAC figures are magenta (§4.49); others ink. StatRow figures are always magenta. */
  brac?: boolean;
  /** E.g. the demo pending marker (`pending`) from the feature. */
  className?: string | undefined;
}

export interface StatsProps extends Omit<ComponentPropsWithoutRef<'dl'>, 'children'> {
  /** Missing values: leave the item out (the cell hides, §4.49). */
  items: readonly StatItem[];
}

/**
 * StatTriplet (DESIGN-SPEC §4.8a, §4.49, Jatra §10.6): a `dl` of up to three columns, gap
 * 12; value `figure` (34/700/wdth 90 from 360px) ink or BRAC magenta, label 14/500
 * ink-muted 4px below. The `dt` comes first in the DOM and shows below its value.
 */
export function StatTriplet({ items, className, ...rest }: StatsProps) {
  return (
    <dl {...rest} className={cx(styles.triplet, className)}>
      {items.map((it, i) => (
        <div key={it.id ?? i} className={cx(styles.cell, it.className)}>
          <dt className={styles.label}>{it.label}</dt>
          <dd className={cx(styles.figure, it.brac && styles.brac)}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * StatRow, "একনজরে ব্র্যাক" (DESIGN-SPEC §4.49, Jatra §10.6): a `dl` of rows between 1px
 * rule-light lines, term `body-strong` 18/600 at the left, the magenta `figure` at the
 * right on the same baseline ("৫৫০+", "১২টি", "৩.৫ লাখ").
 */
export function StatRow({ items, className, ...rest }: StatsProps) {
  return (
    <dl {...rest} className={cx(styles.rows, className)}>
      {items.map((it, i) => (
        <div key={it.id ?? i} className={cx(styles.row, it.className)}>
          <dt className={styles.term}>{it.label}</dt>
          <dd className={cx(styles.figure, styles.brac)}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
