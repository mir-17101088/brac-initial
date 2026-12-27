import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../cx.ts';
import styles from './Switch.module.css';

export interface SwitchProps extends Omit<
  ComponentPropsWithRef<'button'>,
  'children' | 'type' | 'role' | 'onChange'
> {
  /** The row label, 18/1.5/600 (e.g. "ডেটা সাশ্রয়"). */
  label: ReactNode;
  /** A meta line under the label (e.g. "ছবি ট্যাপ করলে লোড হবে"); becomes the description. */
  meta?: ReactNode;
  checked: boolean;
  onCheckedChange?: ((next: boolean) => void) | undefined;
  /** `aria-disabled` (focusable, dashed track, clicks swallowed), e.g. a "শীঘ্রই" layer. */
  disabled?: boolean;
}

/**
 * Switch (DESIGN-SPEC §4.45, §10.6): `<button role="switch" aria-checked>`; Space and Enter
 * toggle it (native button activation). A 56px row: label left, 52×32 track right; the
 * square knob moves with `translateX(20px)` (160ms; it jumps under reduced motion and Lite).
 */
export function Switch({
  label,
  meta,
  checked,
  onCheckedChange,
  disabled = false,
  className,
  onClick,
  ...rest
}: SwitchProps) {
  const id = useId();
  const labelId = `${id}-l`;
  const metaId = `${id}-m`;
  return (
    <button
      {...rest}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={meta ? metaId : undefined}
      aria-disabled={disabled ? true : undefined}
      className={cx(styles.row, checked && styles.on, !disabled && 'tap', className)}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
        if (!e.defaultPrevented) onCheckedChange?.(!checked);
      }}
    >
      <span className={styles.text}>
        <span id={labelId} className={styles.label}>
          {label}
        </span>
        {meta ? (
          <span id={metaId} className={cx('meta', styles.meta)}>
            {meta}
          </span>
        ) : null}
      </span>
      <span aria-hidden="true" className={styles.track}>
        <span className={styles.knob} />
      </span>
    </button>
  );
}
