import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { t } from '../strings/content.ts';
import styles from './WaffleChart.module.css';

export interface WaffleChartProps extends Omit<ComponentPropsWithoutRef<'figure'>, 'children'> {
  /** Share of women, in percent (0-100; decimals are rounded so the three parts sum to 100). */
  women: number;
  /** Share of people who are neither (D18), in percent. Omit when the source has no such figure. */
  other?: number | undefined;
  /**
   * The figure's caption line (subheading). Put the key phrase in `<strong>` to set it in
   * magenta-ink 700: `<>প্রতি ১০০ জন অংশগ্রহণকারীর মধ্যে <strong>৮২ জন নারী</strong></>`.
   */
  caption?: ReactNode;
  /**
   * `waffle` (default): the 10×10 squares (DistrictA). `bar`: the compact 14px split bar under
   * a StatRow (Components5 "StatRow + split bar"), legend at both ends with bold shares.
   */
  variant?: 'waffle' | 'bar';
}

export interface WaffleParts {
  women: number;
  men: number;
  other: number;
}

const clampPct = (n: number | undefined): number =>
  n === undefined || !Number.isFinite(n) ? 0 : Math.min(100, Math.max(0, n));

/**
 * Whole squares out of 100 (largest remainder): women, other and men (the rest) always sum
 * to exactly 100, so the grid is always full. Equal remainders go to the larger part (the
 * smaller relative distortion), then women, other, men.
 */
export function waffleParts(women: number, other?: number): WaffleParts {
  let w = clampPct(women);
  let o = clampPct(other);
  if (w + o > 100) {
    const k = 100 / (w + o);
    w *= k;
    o *= k;
  }
  const exact = [w, o, 100 - w - o] as const;
  const whole = exact.map(Math.floor);
  let left = 100 - whole.reduce((a, b) => a + b, 0);
  const rest = (i: number) => exact[i]! - whole[i]!;
  const order = [0, 1, 2].sort((a, b) => {
    const d = rest(b) - rest(a);
    return Math.abs(d) > 1e-9 ? d : exact[b]! - exact[a]! || a - b;
  });
  for (const i of order) {
    if (left <= 0) break;
    whole[i]! += 1;
    left -= 1;
  }
  return { women: whole[0]!, other: whole[1]!, men: whole[2]! };
}

/**
 * WaffleChart (DESIGN-SPEC §4.49, DistrictA board): 100 squares in a 10×10 grid, gap 4;
 * women filled magenta, men a 1.5px ink outline (fill vs outline, never colour alone), other
 * (D18) filled ink-muted. The grid is one `role="img"` with the sentence as its name
 * ("১০০ জনে ৮২ জন নারী, ১৮ জন পুরুষ"); the legend below repeats the shares as text. Cells
 * run in legend order: women, men, other. No motion (a static chart reads at once).
 * A non-finite `women` renders nothing (missing data: the feature shows its own state).
 * `variant="bar"`: one 14px bar, women magenta from the left, other ink-muted, men the
 * surface-muted rest; the legend spreads under it ("নারী **৮২%**" … "পুরুষ **১৮%**").
 */
export function WaffleChart({
  women,
  other,
  caption,
  variant = 'waffle',
  className,
  ...rest
}: WaffleChartProps) {
  useLang();
  if (!Number.isFinite(women)) return null;
  const hasOther = other !== undefined && Number.isFinite(other);
  const parts = waffleParts(women, hasOther ? other : undefined);
  const label = hasOther
    ? t('waffle.labelOther', { women: parts.women, men: parts.men, other: parts.other })
    : t('waffle.label', { women: parts.women, men: parts.men });

  const head =
    caption !== undefined && caption !== null ? (
      <figcaption className={styles.caption}>{caption}</figcaption>
    ) : null;

  if (variant === 'bar') {
    const segs = [
      { key: 'w', name: t('waffle.women'), n: parts.women, cls: styles.women },
      ...(hasOther
        ? [{ key: 'o', name: t('waffle.other'), n: parts.other, cls: styles.other }]
        : []),
      { key: 'm', name: t('waffle.men'), n: parts.men, cls: styles.rest },
    ];
    return (
      <figure {...rest} className={className}>
        {head}
        <div role="img" aria-label={label} className={styles.bar}>
          {segs.map((g) =>
            g.n > 0 ? <span key={g.key} className={g.cls} style={{ width: `${g.n}%` }} /> : null,
          )}
        </div>
        <ul className={styles.barLegend}>
          {segs.map((g) => (
            <li key={g.key}>
              {g.name}{' '}
              <strong className={g.key === 'w' ? styles.share : undefined}>
                {t('waffle.pct', { n: g.n })}
              </strong>
            </li>
          ))}
        </ul>
      </figure>
    );
  }

  const cells: ReactNode[] = [];
  const push = (n: number, cls: string | undefined, key: string) => {
    for (let i = 0; i < n; i += 1) cells.push(<span key={`${key}${i}`} className={cls} />);
  };
  push(parts.women, cx(styles.cell, styles.women), 'w');
  push(parts.men, styles.cell, 'm');
  if (hasOther) push(parts.other, cx(styles.cell, styles.other), 'o');

  const legend: { key: string; name: string; n: number; swatch: string | undefined }[] = [
    { key: 'w', name: t('waffle.women'), n: parts.women, swatch: styles.women },
    { key: 'm', name: t('waffle.men'), n: parts.men, swatch: undefined },
  ];
  if (hasOther) {
    legend.push({ key: 'o', name: t('waffle.other'), n: parts.other, swatch: styles.other });
  }

  return (
    <figure {...rest} className={className}>
      {head}
      <div role="img" aria-label={label} className={styles.grid}>
        {cells}
      </div>
      <ul className={styles.legend}>
        {legend.map((l) => (
          <li key={l.key} className={styles.item}>
            <span aria-hidden="true" className={cx(styles.swatch, l.swatch)} />
            {l.name} {t('waffle.pct', { n: l.n })}
          </li>
        ))}
      </ul>
    </figure>
  );
}
