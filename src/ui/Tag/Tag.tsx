import type { ReactNode } from 'react';
import { cx } from '../cx.ts';
import styles from './Tag.module.css';

export type TagVariant = 'default' | 'new' | 'sample';

export interface TagProps {
  children: ReactNode;
  /** `new` (নতুন): ink fill. `sample` (নমুনা): dashed ink-muted, for illustrative values. */
  variant?: TagVariant;
  /** On a chapter field or the deep band: edge and text take the surrounding text colour. */
  tone?: 'default' | 'inherit';
  /** A 10×10 leading swatch, as a CSS colour, e.g. `var(--color-magenta)` (programme category). */
  swatch?: string | undefined;
  /** `en` for Latin tags (BCUP, SCDP) in the Bangla UI. */
  lang?: string | undefined;
  /** Expansion of an abbreviation (BRAC-supplied); renders `<abbr title>`. */
  title?: string | undefined;
  /** Render as `<li>` inside a tag list. */
  as?: 'span' | 'li';
  className?: string | undefined;
}

/** Tag (DESIGN-SPEC §4.13, §10.6): 28px, 14/1.3/400, 1px ink edge, never interactive. */
export function Tag({
  children,
  variant = 'default',
  tone = 'default',
  swatch,
  lang,
  title,
  as: El = 'span',
  className,
}: TagProps) {
  return (
    <El
      lang={lang}
      className={cx(
        styles.tag,
        variant === 'new' && styles.new,
        variant === 'sample' && styles.sample,
        tone === 'inherit' && styles.inherit,
        className,
      )}
    >
      {swatch ? (
        <span aria-hidden="true" className={styles.swatch} style={{ background: swatch }} />
      ) : null}
      {title ? <abbr title={title}>{children}</abbr> : children}
    </El>
  );
}
