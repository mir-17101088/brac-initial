import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import { FieldError, FieldMarker, useFieldIds } from './FormField.tsx';
import styles from './FormField.module.css';

export interface CheckboxFieldProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'children' | 'className'
> {
  /** The label beside the box, 18/1.5/600. */
  label: ReactNode;
  /**
   * Shows the marker: true "আবশ্যক" (+ `aria-required`), false "ঐচ্ছিক". Leave it out for a
   * plain setting checkbox with no marker.
   */
  required?: boolean | undefined;
  /** Help under the label text (meta), e.g. the pseudonym advice. */
  hint?: ReactNode;
  /** e.g. "পাঠানোর আগে সম্মতি নিশ্চিত করুন". */
  error?: ReactNode;
  className?: string | undefined;
}

/**
 * CheckboxField, the ConsentCheckbox look (DESIGN-SPEC §4.39, §10.6): a visually hidden real
 * checkbox and a 24px square box (1.5px ink; checked = ink fill + on-ink G:check 18), read from
 * `:checked`, so it works controlled or with React Hook Form's `register()`. The label row is a
 * 44px `.opt` (focus ring via `:focus-within`); help and error sit under it, aligned with the
 * text.
 */
export function CheckboxField({
  label,
  required,
  hint,
  error,
  id,
  className,
  disabled,
  'aria-describedby': describedBy,
  ...input
}: CheckboxFieldProps) {
  const ids = useFieldIds({ id, hint, error, describedBy });
  return (
    <div className={cx(styles.check, className)}>
      <label className={cx('opt', styles.checkRow, !disabled && 'tap')}>
        <input
          {...input}
          id={ids.control}
          type="checkbox"
          disabled={disabled}
          aria-describedby={ids.describedBy}
          aria-invalid={error ? true : undefined}
          aria-required={required ? true : undefined}
          className={cx('vh', styles.checkInput)}
        />
        <span
          aria-hidden="true"
          className={cx(styles.checkBox, error ? styles.checkInvalid : null)}
        >
          <Glyph name="check" size={18} className={styles.checkMark} />
        </span>
        <span className={styles.checkLabel}>
          {label}
          {required !== undefined ? <FieldMarker required={required} /> : null}
        </span>
      </label>
      {hint ? (
        <p id={ids.hint} className={cx('meta', styles.checkHint)}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <FieldError id={ids.error} className={styles.checkError}>
          {error}
        </FieldError>
      ) : null}
    </div>
  );
}
