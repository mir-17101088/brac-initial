import type { ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { formatNumber } from '../../lib/format/index.ts';
import { cx, type FieldKey } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import { t } from '../strings/primitives.ts';
import { TextButton, TextLink } from '../TextLink/index.ts';
import styles from './Stepper.module.css';

/** "ধাপ ২ / ৩" in the UI language: for `document.title` and a vh legend prefix. */
export function stepLabel(step: number, total: number): string {
  return t('stepper.label', { n: step, total });
}

const FIELD_CLASS: Record<FieldKey, string | undefined> = {
  district: styles.fDistrict,
  brac: styles.fBrac,
  context: styles.fContext,
  visit: styles.fVisit,
  you: styles.fYou,
  deep: styles.fDeep,
};

export interface StepperProps {
  /** 1-based. */
  step: number;
  total: number;
  /** Shows the small "আগের ধাপ" back button (G:back 16) from step 2. */
  onBack?: (() => void) | undefined;
  /** Or a back link (when steps are routes). */
  backHref?: string | undefined;
  /**
   * On a chapter field (step 1 sits on the cyan "you" field): the label is 15/1.55/600 in the
   * field's text colour, done bars the text colour, upcoming bars the field's numeral colour
   * (black / white on cyan, in both themes).
   */
  field?: FieldKey | undefined;
  className?: string | undefined;
}

/**
 * The mobile Stepper (DESIGN-SPEC §4.37, §10.6): back (steps 2+), "ধাপ ২ / ৩" and three 4px
 * bars (aria-hidden). Goes above the step's legend, e.g. OptionCardGroup's `before` slot. On a
 * step change the feature moves focus to the legend and sets `document.title` with
 * `stepLabel()`.
 */
export function Stepper({ step, total, onBack, backHref, field, className }: StepperProps) {
  useLang();
  const back = step >= 2 ? t('stepper.back') : null;
  return (
    <div
      className={cx(
        styles.stepper,
        field && styles.onField,
        field && FIELD_CLASS[field],
        className,
      )}
    >
      {back && backHref !== undefined ? (
        <TextLink href={backHref} small icon="back" className={styles.back}>
          {back}
        </TextLink>
      ) : back && onBack ? (
        <TextButton small icon="back" className={styles.back} onClick={onBack}>
          {back}
        </TextButton>
      ) : null}
      <p className={styles.label}>{stepLabel(step, total)}</p>
      <div aria-hidden="true" className={styles.bars}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cx(styles.bar, i < step && styles.barOn)} />
        ))}
      </div>
    </div>
  );
}

export interface StepperRailProps {
  /** The step names, in order (১ মতামতের ধরন · ২ বিস্তারিত · ৩ জমা দেওয়ার আগে দেখে নিন). */
  steps: ReadonlyArray<ReactNode>;
  /** 1-based current step. */
  current: number;
  /** Makes done steps buttons that go back to them. */
  onSelect?: ((step: number) => void) | undefined;
  /** The list's name. Default "ধাপসমূহ". */
  label?: string | undefined;
  className?: string | undefined;
}

/**
 * The desktop Stepper rail (DESIGN-SPEC §4.37): an `<ol>` of 56px rows with a 32px square:
 * done = ink fill + G:check (+ vh "সম্পন্ন"), current = ink fill + numeral and
 * `aria-current="step"`, upcoming = 1px rule + ink-muted numeral; names 16/1.25/600, current
 * ink, others ink-muted.
 */
export function StepperRail({ steps, current, onSelect, label, className }: StepperRailProps) {
  const lang = useLang();
  return (
    <ol aria-label={label ?? t('stepper.list')} className={cx(styles.rail, className)}>
      {steps.map((name, i) => {
        const n = i + 1;
        const done = n < current;
        const now = n === current;
        const inner = (
          <>
            <span
              aria-hidden="true"
              className={cx(styles.square, done || now ? styles.squareOn : null)}
            >
              {done ? <Glyph name="check" size={18} /> : formatNumber(n, lang)}
            </span>
            <span className={cx(styles.name, now && styles.nameNow)}>
              {name}
              {done ? <span className="vh"> ({t('stepper.done')})</span> : null}
            </span>
          </>
        );
        return (
          <li key={n} aria-current={now ? 'step' : undefined} className={styles.row}>
            {done && onSelect ? (
              <button
                type="button"
                className={cx(styles.rowInner, styles.rowButton, 'tap')}
                onClick={() => onSelect(n)}
              >
                {inner}
              </button>
            ) : (
              <span className={styles.rowInner}>{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
