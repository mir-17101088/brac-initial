import {
  useId,
  useState,
  type ChangeEvent,
  type ComponentPropsWithRef,
  type ReactNode,
} from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { AlertMark, Glyph } from '../icons/index.ts';
import { t } from '../strings/primitives.ts';
import styles from './FormField.module.css';

/** What every field takes besides its control's own attributes. */
export interface FieldProps {
  /** The visible `<label>`, 18/1.5/600. */
  label: ReactNode;
  /**
   * Shows " *" and "আবশ্যক" after the label and sets `aria-required` (forms run `noValidate`;
   * validation is the form's). Default false: "ঐচ্ছিক".
   */
  required?: boolean;
  /** Help text under the label (meta, 4px below); linked with `aria-describedby`. */
  hint?: ReactNode;
  /** The error message: 2px ink edge, `aria-invalid`, message under the control. */
  error?: ReactNode;
  /**
   * The control's id (ErrorSummary links to `#id`). Default: generated. With React Hook Form,
   * pass the field name or a stable id so the summary can link to it.
   */
  id?: string | undefined;
  /** Class for the field wrapper (the control gets its own via `controlClassName`). */
  className?: string | undefined;
}

/** Ids and `aria-describedby` for a field: hint first, then error, then any caller ids. */
export function useFieldIds(o: {
  id?: string | undefined;
  hint?: ReactNode;
  error?: ReactNode;
  describedBy?: string | undefined;
}) {
  const auto = useId();
  const control = o.id ?? `${auto}-c`;
  const hint = o.hint ? `${auto}-h` : undefined;
  const error = o.error ? `${auto}-e` : undefined;
  return { control, hint, error, describedBy: cx(hint, error, o.describedBy) || undefined };
}

/** A field error line (§4.35): alert mark 20 + 15/1.55/600 ink text. Never red. */
export function FieldError({
  id,
  children,
  className,
}: {
  id?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <p id={id} className={cx(styles.error, className)}>
      <AlertMark size={20} />
      <span>{children}</span>
    </p>
  );
}

// No-break space + star: the star never starts a line on its own.
const NBSP_STAR = String.fromCharCode(160) + '*';

/** The required/optional marker (14/1.5/500 ink-muted), 8px after the label text. */
export function FieldMarker({ required }: { required: boolean }) {
  useLang();
  return (
    <>
      {required ? <span aria-hidden="true">{NBSP_STAR}</span> : null}
      <span className={cx('lbl', styles.marker)}>
        {/* A word break for the accessible name; the 8px margin is the visible gap. */}
        <span className="vh"> </span>
        {required ? t('field.required') : t('field.optional')}
      </span>
    </>
  );
}

interface ShellProps {
  label: ReactNode;
  required: boolean;
  hint: ReactNode;
  error: ReactNode;
  disabled: boolean | undefined;
  ids: ReturnType<typeof useFieldIds>;
  className: string | undefined;
  /** The bordered control; the box gets the global `.field` focus ring. */
  children: ReactNode;
  /** Between the control and the error (the textarea counter). */
  after?: ReactNode;
}

function FieldShell({
  label,
  required,
  hint,
  error,
  disabled,
  ids,
  className,
  children,
  after,
}: ShellProps) {
  return (
    <div className={cx(styles.wrap, disabled && styles.isDisabled, className)}>
      <label htmlFor={ids.control} className={styles.label}>
        {label}
        <FieldMarker required={required} />
      </label>
      {hint ? (
        <p id={ids.hint} className={cx('meta', styles.hint)}>
          {hint}
        </p>
      ) : null}
      <div className={cx('field', styles.box)}>{children}</div>
      {after}
      {error ? <FieldError id={ids.error}>{error}</FieldError> : null}
    </div>
  );
}

function controlAria(o: {
  required: boolean;
  error: ReactNode;
  ids: ReturnType<typeof useFieldIds>;
}) {
  return {
    id: o.ids.control,
    'aria-describedby': o.ids.describedBy,
    'aria-invalid': o.error ? (true as const) : undefined,
    'aria-required': o.required ? (true as const) : undefined,
  };
}

// ---- Text, email, URL, phone -------------------------------------------------------------

export interface TextFieldProps
  extends FieldProps, Omit<ComponentPropsWithRef<'input'>, keyof FieldProps | 'type' | 'children'> {
  /**
   * `url`: `inputMode="url"`, `lang="en"`, placeholder "https://" (§4.35). `email` and `tel`
   * get their keyboards from the type. Default `text`.
   */
  type?: 'text' | 'email' | 'url' | 'tel' | 'search';
  controlClassName?: string | undefined;
}

/** A single-line field (DESIGN-SPEC §4.35, §10.6). Spread React Hook Form's `register()` on it. */
export function TextField({
  label,
  required = false,
  hint,
  error,
  id,
  className,
  controlClassName,
  type = 'text',
  disabled,
  'aria-describedby': describedBy,
  ...input
}: TextFieldProps) {
  const ids = useFieldIds({ id, hint, error, describedBy });
  const latin =
    type === 'url' || type === 'email'
      ? {
          lang: 'en',
          spellCheck: false,
          autoCapitalize: 'off',
          ...(type === 'url' ? { inputMode: 'url' as const, placeholder: 'https://' } : {}),
        }
      : {};
  return (
    <FieldShell {...{ label, required, hint, error, disabled, ids, className }}>
      <input
        {...latin}
        {...input}
        {...controlAria({ required, error, ids })}
        type={type}
        disabled={disabled}
        className={cx(styles.control, error ? styles.invalid : null, controlClassName)}
      />
    </FieldShell>
  );
}

// ---- Textarea with counter -----------------------------------------------------------------

export interface TextAreaFieldProps
  extends FieldProps, Omit<ComponentPropsWithRef<'textarea'>, keyof FieldProps | 'children'> {
  /**
   * Shows the counter "০ / ২০০০" under the control, right. It turns ink within 100 of the
   * limit, and only then is it announced (a polite live region). Not a hard `maxLength`:
   * pasting more shows the "too long" error instead of cutting text off.
   */
  maxChars?: number | undefined;
  controlClassName?: string | undefined;
}

const NEAR_LIMIT = 100;

/**
 * A multi-line field (§4.35): rows 5, min-height 160, resizes vertically. The counter follows
 * `value` when controlled, else what the user types (after a React Hook Form `reset()`, pass
 * `value={watch(name)}` so it recounts).
 */
export function TextAreaField({
  label,
  required = false,
  hint,
  error,
  id,
  className,
  controlClassName,
  maxChars,
  disabled,
  rows = 5,
  value,
  defaultValue,
  onChange,
  'aria-describedby': describedBy,
  ...textarea
}: TextAreaFieldProps) {
  useLang();
  const ids = useFieldIds({ id, hint, error, describedBy });
  const [typed, setTyped] = useState(() => String(defaultValue ?? '').length);
  const count = value !== undefined ? String(value).length : typed;
  const left = maxChars !== undefined ? maxChars - count : 0;
  const near = maxChars !== undefined && left <= NEAR_LIMIT;

  const counter =
    maxChars !== undefined ? (
      <p className={cx('lbl', styles.counter, near && styles.near)}>
        <span aria-hidden="true">{t('field.counter', { n: count, max: maxChars })}</span>
        <span className="vh" aria-live="polite">
          {near
            ? left >= 0
              ? t('field.remaining', { n: left })
              : t('field.over', { n: -left })
            : ''}
        </span>
      </p>
    ) : null;

  return (
    <FieldShell {...{ label, required, hint, error, disabled, ids, className }} after={counter}>
      <textarea
        {...textarea}
        {...controlAria({ required, error, ids })}
        rows={rows}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        className={cx(
          styles.control,
          styles.textarea,
          error ? styles.invalid : null,
          controlClassName,
        )}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
          setTyped(e.target.value.length);
          onChange?.(e);
        }}
      />
    </FieldShell>
  );
}

// ---- Select --------------------------------------------------------------------------------

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** `en` for a Latin option in the Bangla UI. */
  lang?: string | undefined;
}

export interface SelectFieldProps
  extends FieldProps, Omit<ComponentPropsWithRef<'select'>, keyof FieldProps | 'multiple'> {
  /** The options; or pass `<option>` children. */
  options?: ReadonlyArray<SelectOption> | undefined;
  /** A first empty option ("বাছাই করুন"), value "". */
  placeholder?: string | undefined;
  controlClassName?: string | undefined;
}

/**
 * A native select (§4.35): `appearance: none` in the input box with G:chev-d 20 at right 16.
 * The native list follows the theme through the root `color-scheme`.
 */
export function SelectField({
  label,
  required = false,
  hint,
  error,
  id,
  className,
  controlClassName,
  options,
  placeholder,
  disabled,
  children,
  'aria-describedby': describedBy,
  ...select
}: SelectFieldProps) {
  const ids = useFieldIds({ id, hint, error, describedBy });
  return (
    <FieldShell {...{ label, required, hint, error, disabled, ids, className }}>
      <select
        {...select}
        {...controlAria({ required, error, ids })}
        disabled={disabled}
        className={cx(
          styles.control,
          styles.select,
          error ? styles.invalid : null,
          controlClassName,
        )}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options?.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled} lang={o.lang}>
            {o.label}
          </option>
        ))}
        {children}
      </select>
      <span aria-hidden="true" className={styles.chev}>
        <Glyph name="chev-d" size={20} />
      </span>
    </FieldShell>
  );
}
