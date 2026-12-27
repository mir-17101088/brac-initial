// Type a name, get districts and offices. The page decides what a choice does: a link to a page
// (search) or a value (the route picker, the game).
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Shape } from '../atlas/Shape.tsx';
import { Icon, type IconName } from './Icon.tsx';
import styles from './PlaceSearch.module.css';

export interface PlaceRow {
  key: string;
  name: string;
  note?: string;
  /** District outline; without it the row gets an icon. */
  mark?: string;
  /** Default: the office icon. */
  icon?: IconName;
  /** An arrow at the end: the row opens something other than a place. */
  arrow?: boolean;
  to?: string;
}
export interface PlaceGroup {
  title?: string;
  rows: readonly PlaceRow[];
}
export interface PlaceSearchProps {
  label: string;
  value: string;
  onChange: (text: string) => void;
  groups: readonly PlaceGroup[];
  onPick?: (row: PlaceRow) => void;
  /** Shown when nothing matches. */
  empty?: ReactNode;
  /** Put the cursor in the field on open. */
  focus?: boolean;
  /** Fewer, tighter rows, for inside a panel. */
  small?: boolean;
  /** Between the field and the rows. */
  children?: ReactNode;
}

export function PlaceSearch({
  label,
  value,
  onChange,
  groups,
  onPick,
  empty,
  focus = false,
  small = false,
  children,
}: PlaceSearchProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) input.current?.focus({ preventScroll: true });
  }, [focus]);
  const shown = groups.filter((g) => g.rows.length);
  const row = (r: PlaceRow) => (
    <>
      {r.mark ? (
        <Shape mark={r.mark} size={28} />
      ) : (
        <Icon name={r.icon ?? 'building'} className={styles.icon} />
      )}
      <span className={styles.name}>{r.name}</span>
      {r.note ? <span className={styles.note}>{r.note}</span> : null}
      {r.arrow ? <Icon name="right" size={20} className={styles.arrow} /> : null}
    </>
  );
  return (
    <div ref={list} className={small ? styles.small : undefined}>
      <label className={styles.field} htmlFor={id}>
        <Icon name="search" size={22} />
        <span className="vh">{label}</span>
        <input
          ref={input}
          id={id}
          type="text"
          inputMode="search"
          autoComplete="off"
          placeholder={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter takes the first match, as the phone keyboard's search key should.
            if (e.key === 'Enter' && value.trim())
              list.current?.querySelector<HTMLElement>('li a, li button')?.click();
          }}
        />
        {value ? (
          <button
            type="button"
            aria-label="লেখা মুছুন"
            onClick={() => {
              onChange('');
              input.current?.focus();
            }}
          >
            <Icon name="close" size={20} />
          </button>
        ) : null}
      </label>
      {children}
      {shown.map((g) => (
        <section key={g.title ?? 'all'} className={styles.group}>
          {g.title ? <h2>{g.title}</h2> : null}
          <ul>
            {g.rows.map((r) => (
              <li key={r.key}>
                {r.to ? (
                  <Link className={styles.row} to={r.to}>
                    {row(r)}
                  </Link>
                ) : (
                  <button type="button" className={styles.row} onClick={() => onPick?.(r)}>
                    {row(r)}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {shown.length ? null : <div className={styles.empty}>{empty}</div>}
    </div>
  );
}
