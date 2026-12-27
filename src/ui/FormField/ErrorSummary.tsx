import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { AlertMark } from '../icons/index.ts';
import { t } from '../strings/primitives.ts';
import { TextLink } from '../TextLink/index.ts';
import styles from './FormField.module.css';

export interface SummaryError {
  /** The control's id (the radio group's first radio for an OptionCardGroup). */
  id: string;
  /** The field's label, e.g. "বিস্তারিত তথ্য". */
  label: ReactNode;
  /** The field's message, e.g. "অন্তত ২০ অক্ষর লিখুন". */
  message: ReactNode;
}

export interface ErrorSummaryProps {
  errors: ReadonlyArray<SummaryError>;
  /** Default "{n}টি ঘর ঠিক করুন". */
  title?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  /**
   * Focus moves to the summary on mount and whenever this changes. Pass the form's submit
   * count (or remount with `key={submitCount}`), so every failed submit lands here.
   */
  focusKey?: unknown;
  className?: string | undefined;
}

/** Moves to a field: scrolls its field block into view and focuses the control. */
export function focusField(id: string): boolean {
  const el = document.getElementById(id);
  if (!el) return false;
  const block = el.closest('fieldset') ?? el.parentElement ?? el;
  if (typeof block.scrollIntoView === 'function') block.scrollIntoView({ block: 'center' });
  el.focus({ preventScroll: true });
  return true;
}

/**
 * The error summary (DESIGN-SPEC §4.35): first in the step, 2px ink frame, takes focus on
 * submit (`tabIndex={-1}`, a labelled group so the heading is read), heading with the alert
 * mark, then one link per field ("বিস্তারিত তথ্য: অন্তত ২০ অক্ষর লিখুন") that focuses it.
 * Renders nothing when there are no errors.
 */
export function ErrorSummary({
  errors,
  title,
  headingLevel = 3,
  focusKey,
  className,
}: ErrorSummaryProps) {
  useLang();
  const ref = useRef<HTMLDivElement>(null);
  const headingId = useId();
  const has = errors.length > 0;

  useEffect(() => {
    if (has) ref.current?.focus();
  }, [has, focusKey]);

  if (!has) return null;
  const H = `h${headingLevel}` as const;
  const n = errors.length;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="group"
      aria-labelledby={headingId}
      className={cx(styles.summary, className)}
    >
      <H id={headingId} className={styles.summaryTitle}>
        <AlertMark size={20} />
        <span>{title ?? (n === 1 ? t('summary.titleOne', { n }) : t('summary.title', { n }))}</span>
      </H>
      <ul className={styles.summaryList}>
        {errors.map((e) => (
          <li key={e.id}>
            <TextLink
              href={`#${e.id}`}
              icon="none"
              onClick={(ev: MouseEvent<HTMLAnchorElement>) => {
                if (focusField(e.id)) ev.preventDefault();
              }}
            >
              {e.label}: {e.message}
            </TextLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
