import { useId, type ChangeEvent, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx, type FieldKey } from '../cx.ts';
import { AlertMark } from '../icons/index.ts';
import { FieldMarker } from '../FormField/index.ts';
import styles from './OptionCard.module.css';

const FIELD_CLASS: Record<FieldKey, string | undefined> = {
  district: styles.fDistrict,
  brac: styles.fBrac,
  context: styles.fContext,
  visit: styles.fVisit,
  you: styles.fYou,
  deep: styles.fDeep,
};

export interface OptionCardProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'children' | 'className'
> {
  label: ReactNode;
  /** A meta line under the label. */
  hint?: ReactNode;
  /** 56px rows for lists in a sheet (FilterSelect, reject reason). Default 60px cards. */
  compact?: boolean;
  /**
   * The chapter field the card sits on: selected cards add a 2px edge in the field's text
   * colour, ≥3:1 against the field in both themes (Decision 10; black on cyan).
   */
  field?: FieldKey | undefined;
  className?: string | undefined;
}

/**
 * OptionCard (DESIGN-SPEC §4.36, §10.6): a real radio. The `<input type="radio">` is visually
 * hidden but focusable; the label is the 60px card. Selected = ink fill (white at night) with
 * the on-ink ring and dot. State is read from the input (`:checked` sibling selectors), so it
 * works controlled or uncontrolled (React Hook Form `register`).
 */
export function OptionCard({
  label,
  hint,
  compact = false,
  field,
  className,
  disabled,
  ...input
}: OptionCardProps) {
  return (
    <label
      className={cx(
        styles.opt,
        compact && styles.compact,
        field && styles.onField,
        field && FIELD_CLASS[field],
        'opt',
        !disabled && 'tap',
        className,
      )}
    >
      <input {...input} type="radio" disabled={disabled} className={cx('vh', styles.input)} />
      <span aria-hidden="true" className={styles.face} />
      <span aria-hidden="true" className={styles.ring}>
        <span className={styles.dot} />
      </span>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        {hint ? <span className={styles.hint}>{hint}</span> : null}
      </span>
    </label>
  );
}

export interface Option<V extends string> {
  value: V;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
}

/** What React Hook Form's `register(name)` returns; spread onto every radio. */
export interface RadioRegistration {
  name: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => unknown;
  onBlur: (e: ChangeEvent<HTMLInputElement>) => unknown;
  ref: (el: HTMLInputElement | null) => void;
}

export interface OptionCardGroupProps<V extends string> {
  /** The question. With `legendSize="title"` it is the step heading (28/600). */
  legend: ReactNode;
  legendSize?: 'label' | 'title';
  /** Shown above the legend inside the fieldset (the mobile Stepper). */
  before?: ReactNode;
  options: ReadonlyArray<Option<V>>;
  /** Radio name; taken from `registration` when given. */
  name?: string;
  /** Controlled value. */
  value?: V | undefined;
  defaultValue?: V | undefined;
  onChange?: ((value: V) => void) | undefined;
  /** React Hook Form: `registration={register('kind')}` (uncontrolled). */
  registration?: RadioRegistration | undefined;
  /** " *" + "আবশ্যক" after the legend, or "ঐচ্ছিক" (default false, as every field). */
  required?: boolean;
  hint?: ReactNode;
  /** Shown above the options; every radio gets `aria-invalid` and the message id. */
  error?: ReactNode;
  compact?: boolean;
  field?: FieldKey | undefined;
  /** Id of the first radio, for ErrorSummary links. Default: generated. */
  id?: string | undefined;
  className?: string | undefined;
}

/**
 * The OptionCard radio group (§4.36): `<fieldset>` + `<legend>`, options 8px apart. Arrow keys
 * move between the radios natively (same `name`).
 */
export function OptionCardGroup<V extends string>({
  legend,
  legendSize = 'label',
  before,
  options,
  name,
  value,
  defaultValue,
  onChange,
  registration,
  required = false,
  hint,
  error,
  compact = false,
  field,
  id,
  className,
}: OptionCardGroupProps<V>) {
  const auto = useId();
  const firstId = id ?? `${auto}-0`;
  const hintId = `${auto}-h`;
  const errId = `${auto}-e`;
  const describedBy = cx(hint ? hintId : null, error ? errId : null) || undefined;
  const groupName = registration?.name ?? name ?? auto;

  return (
    <fieldset
      className={cx(
        styles.group,
        field && styles.groupOnField,
        field && FIELD_CLASS[field],
        className,
      )}
    >
      {before}
      <legend className={cx(styles.legend, legendSize === 'title' && styles.title)}>
        {legend}
        <FieldMarker required={required} />
      </legend>
      {hint ? (
        <p id={hintId} className={cx('meta', styles.groupHint)}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errId} className={styles.error}>
          <AlertMark />
          <span>{error}</span>
        </p>
      ) : null}
      <div className={styles.options}>
        {options.map((o, i) => {
          const control =
            value !== undefined
              ? { checked: value === o.value }
              : defaultValue !== undefined && !registration
                ? { defaultChecked: defaultValue === o.value }
                : {};
          return (
            <OptionCard
              key={o.value}
              {...registration}
              {...control}
              id={i === 0 ? firstId : undefined}
              name={groupName}
              value={o.value}
              label={o.label}
              hint={o.hint}
              disabled={o.disabled}
              compact={compact}
              field={field}
              aria-describedby={describedBy}
              aria-invalid={error ? true : undefined}
              onChange={(e) => {
                void registration?.onChange(e);
                if (e.target.checked) onChange?.(o.value);
              }}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
