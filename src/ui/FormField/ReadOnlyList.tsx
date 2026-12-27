import type { ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import { t } from '../strings/primitives.ts';
import styles from './FormField.module.css';

export interface ReadOnlyItem {
  term: ReactNode;
  value: ReactNode;
  /** `en` for a Latin value (email) in the Bangla UI. */
  lang?: string | undefined;
}

export interface ReadOnlyListProps {
  items: ReadonlyArray<ReadOnlyItem>;
  /** The note above the list, with G:lock 16. Default "ব্র্যাক অ্যাকাউন্ট থেকে". */
  note?: ReactNode;
  className?: string | undefined;
}

/**
 * Read-only identity (DESIGN-SPEC §4.35): not inputs but a `<dl>` (term 14/500 ink-muted,
 * value 18/1.5 ink, 1px rule-light between rows) under one lock note.
 */
export function ReadOnlyList({ items, note, className }: ReadOnlyListProps) {
  useLang();
  return (
    <div className={className}>
      <p className={cx('meta', styles.roNote)}>
        <Glyph name="lock" size={16} />
        <span>{note ?? t('field.readonlyNote')}</span>
      </p>
      <dl className={styles.roList}>
        {items.map((it, i) => (
          <div key={i} className={styles.roRow}>
            <dt className="lbl">{it.term}</dt>
            <dd className={styles.roValue} lang={it.lang}>
              {it.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
