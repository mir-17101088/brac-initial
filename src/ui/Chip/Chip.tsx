import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { formatNumber } from '../../lib/format/index.ts';
import { cx } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import styles from './Chip.module.css';

export interface ChipProps extends Omit<ComponentPropsWithRef<'button'>, 'children' | 'type'> {
  children: ReactNode;
  /** Optional count after the label ("রাজবাড়ী সদর ১১"); numbers take the UI digits. */
  count?: number | string | undefined;
  /**
   * Filter chip: the pressed state (`aria-pressed`). Select chip: a value is chosen, so it
   * shows in the selected (ink) style.
   */
  selected?: boolean;
  /**
   * FilterSelect (more than 6 options): opens a sheet, so it is `aria-haspopup="dialog"` with
   * a trailing chevron instead of a toggle.
   */
  select?: boolean;
  /** Leading glyph, e.g. a LayerChip's pin shape. */
  glyph?: ReactNode;
  /** `aria-disabled`: dashed edge, muted, clicks swallowed. Empty filters are not rendered at all. */
  disabled?: boolean;
}

/**
 * FilterChip (DESIGN-SPEC §4.11, §10.6): 40px visual with a 44px hit area, selected = ink
 * fill in both themes. A toggle button (`aria-pressed`); single-select rows keep exactly one
 * pressed. Group chips with ChipGroup.
 */
export function Chip({
  children,
  count,
  selected = false,
  select = false,
  glyph,
  disabled = false,
  className,
  onClick,
  ...rest
}: ChipProps) {
  const lang = useLang();
  const shown = typeof count === 'number' ? formatNumber(count, lang) : count;
  return (
    <button
      {...rest}
      type="button"
      aria-pressed={select ? undefined : selected}
      aria-haspopup={select ? 'dialog' : undefined}
      aria-disabled={disabled ? true : undefined}
      className={cx(styles.chip, selected && styles.selected, 'hit', !disabled && 'tap', className)}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    >
      {glyph}
      {children}
      {/* The space keeps label and count two words for screen readers (flex drops it visually). */}
      {shown !== undefined && shown !== '' ? (
        <>
          {' '}
          <span className={styles.count}>{shown}</span>
        </>
      ) : null}
      {select ? <Glyph name="chev-d" size={16} /> : null}
    </button>
  );
}

export interface ChipGroupProps {
  /** The group's name, e.g. "উপজেলা" (`role="group"` + `aria-label`). */
  label: string;
  children: ReactNode;
  /** A horizontal scroll rail (the last chip cut by the edge is the cue). Default true. */
  rail?: boolean;
  /**
   * The visually hidden status after a change, e.g. "রাজবাড়ী সদরের ১১টি শাখা দেখাচ্ছে"
   * (`role="status"`, announced politely).
   */
  status?: string | undefined;
  className?: string | undefined;
}

/** A row of chips (§4.11): `role="group"`, a rail with the page gutter, and a status line. */
export function ChipGroup({ label, children, rail = true, status, className }: ChipGroupProps) {
  return (
    <>
      <div
        role="group"
        aria-label={label}
        className={cx(styles.group, rail ? cx('rail', styles.rail) : styles.wrap, className)}
      >
        {children}
      </div>
      <p role="status" className="vh">
        {status ?? ''}
      </p>
    </>
  );
}
