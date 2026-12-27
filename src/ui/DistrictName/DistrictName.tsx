import type { ComponentPropsWithoutRef, CSSProperties } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { t } from '../strings/content.ts';
import styles from './DistrictName.module.css';

type Ranges<V> = { compact: V; mobile: V; tablet: V; desktop: V };

/**
 * How a district name fits one line (structural twin of the API's `NameFit`, DESIGN-SPEC
 * §10.4, CR-3): per breakpoint range the wdth (75-100, `font-stretch` %) and, only where
 * wdth 75 still overflows, a smaller font size in px (null = the display-xl size).
 */
export interface NameFit {
  wdth: Ranges<number>;
  size: Ranges<number | null>;
}

export interface DistrictNameProps extends Omit<ComponentPropsWithoutRef<'h1'>, 'children'> {
  /** The name in the page language ("রাজবাড়ী"). */
  name: string;
  /** `name_fit.bn` / `name_fit.en`; null or omitted = no condensing (wdth 100). */
  fit?: NameFit | null | undefined;
  /** h1 in the hero (default); h2 where the name heads a card or a section. */
  as?: 'h1' | 'h2';
}

type FitVars = CSSProperties & Record<`--${string}`, string | number>;

function fitVars(fit: NameFit | null | undefined): FitVars | undefined {
  if (!fit) return undefined;
  const v: FitVars = {
    '--fit-c': fit.wdth.compact,
    '--fit-m': fit.wdth.mobile,
    '--fit-t': fit.wdth.tablet,
    '--fit-d': fit.wdth.desktop,
  };
  if (fit.size.compact !== null) v['--fs-c'] = `${fit.size.compact}px`;
  if (fit.size.mobile !== null) v['--fs-m'] = `${fit.size.mobile}px`;
  if (fit.size.tablet !== null) v['--fs-t'] = `${fit.size.tablet}px`;
  if (fit.size.desktop !== null) v['--fs-d'] = `${fit.size.desktop}px`;
  return v;
}

/**
 * DistrictName (DESIGN-SPEC §4.8a, §10.4): the hero name on one line at `display-xl`,
 * fitted by the font's wdth axis alone (base.css `.district-name` reads `--fit-*`; this adds
 * the per-range size overrides). A hidden " জেলা" completes the heading for screen readers.
 */
export function DistrictName({
  name,
  fit,
  as: H = 'h1',
  className,
  style,
  ...rest
}: DistrictNameProps) {
  useLang();
  return (
    <H
      {...rest}
      className={cx('district-name', styles.name, className)}
      style={{ ...fitVars(fit), ...style }}
    >
      {name}{' '}
      {/* The space sits outside the hidden span: it collapses at the line end, and every
          accessible-name algorithm keeps it. */}
      <span className="vh">{t('district.suffix')}</span>
    </H>
  );
}
