import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '../cx.ts';
import styles from './SegmentedControl.module.css';

export interface SegmentOption<V extends string> {
  value: V;
  label: ReactNode;
  /** `en` for "English" in the Bangla language control. */
  lang?: string | undefined;
}

export interface SegmentedControlProps<V extends string> {
  /** The group name, e.g. "ভাষা" or "থিম" (`aria-label` of the radiogroup). */
  label: string;
  options: ReadonlyArray<SegmentOption<V>>;
  value: V;
  onChange: (value: V) => void;
  className?: string | undefined;
}

/**
 * SegmentedControl (DESIGN-SPEC §4.44, §10.1 theme control): a radiogroup of `role="radio"`
 * buttons with a roving tabindex. Tab enters on the checked segment; arrow keys (and Home/End)
 * move focus and select, as radios do; Space/Enter select the focused segment. Selected = ink
 * fill. Selecting keeps focus on the segment (§10.1).
 */
export function SegmentedControl<V extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<V>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const current = options.findIndex((o) => o.value === value);
  const tabStop = current === -1 ? 0 : current;

  const move = (from: number, e: KeyboardEvent<HTMLButtonElement>) => {
    const n = options.length;
    let to: number;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        to = (from + 1) % n;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        to = (from - 1 + n) % n;
        break;
      case 'Home':
        to = 0;
        break;
      case 'End':
        to = n - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    const opt = options[to];
    if (!opt) return;
    refs.current[to]?.focus();
    if (opt.value !== value) onChange(opt.value);
  };

  return (
    <div role="radiogroup" aria-label={label} className={cx(styles.group, className)}>
      {options.map((o, i) => {
        const on = i === current;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={i === tabStop ? 0 : -1}
            lang={o.lang}
            className={cx(styles.seg, on && styles.on, 'tap', 'inset')}
            onClick={() => {
              if (!on) onChange(o.value);
            }}
            onKeyDown={(e) => move(i, e)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
