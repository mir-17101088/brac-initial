import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cx } from '../cx.ts';
import styles from './SectionHeader.module.css';

export interface SectionHeaderProps extends Omit<ComponentPropsWithoutRef<'header'>, 'title'> {
  title: ReactNode;
  /** Optional sub-line (meta 15/1.55 ink-muted), 8px below the title. */
  sub?: ReactNode;
  /**
   * 3 on district pages (under the chapter door's h2), 2 on other pages; 4 is the sub-section
   * heading (subheading role, 40px above).
   */
  level?: 2 | 3 | 4;
  /** The heading's id: the door index and "ভুল জানান" link to it. */
  id?: string;
  /** 24px to the content instead of 16 (the next element is a photo). */
  beforePhoto?: boolean;
  /** On a chapter field or the risk band: takes the surrounding text colour. */
  onField?: boolean;
}

/**
 * SectionHeader (DESIGN-SPEC §4.8, §10.6): `title` role 28/1.3/600 (dark 580) in ink, an
 * optional meta sub-line, 16px (or 24px before a photo) to the content.
 */
export function SectionHeader({
  title,
  sub,
  level = 3,
  id,
  beforePhoto = false,
  onField = false,
  className,
  ...rest
}: SectionHeaderProps) {
  const H = level === 2 ? 'h2' : level === 3 ? 'h3' : 'h4';
  return (
    <header
      {...rest}
      className={cx(
        styles.header,
        level === 4 && styles.sub,
        beforePhoto && styles.beforePhoto,
        onField && styles.onField,
        className,
      )}
    >
      <H id={id} className={level === 4 ? styles.subTitle : styles.title}>
        {title}
      </H>
      {sub ? <p className={styles.line}>{sub}</p> : null}
    </header>
  );
}
