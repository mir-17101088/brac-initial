import { Fragment } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { t } from '../strings/shell.ts';
import { AppLink } from '../TextLink/link.tsx';
import styles from './Breadcrumb.module.css';

export interface Crumb {
  label: string;
  /** Omitted on the current page (the last item): plain text with `aria-current="page"`. */
  href?: string | undefined;
  lang?: string | undefined;
}

export interface BreadcrumbProps {
  /**
   * Outermost first. The current page, if shown, is the last item without an `href`; the
   * mobile hero passes just the division link (no current item).
   */
  items: readonly Crumb[];
  className?: string | undefined;
}

/**
 * Breadcrumb (DESIGN-SPEC §4.6): `<nav aria-label="অবস্থান"><ol>`; links 14/1.5/500 ink-muted
 * with a 44px hit area; a "/" in ink-muted (aria-hidden) between items; the current item in
 * ink with `aria-current="page"`. Desktop, and the mobile hero's single division link.
 */
export function Breadcrumb({ items, className }: BreadcrumbProps) {
  useLang();
  return (
    <nav aria-label={t('breadcrumb.nav')} className={className}>
      <ol className={styles.list}>
        {items.map((c, i) => (
          <li key={`${String(i)}-${c.label}`} className={styles.item}>
            {i > 0 ? (
              <Fragment>
                <span aria-hidden="true" className={styles.sep}>
                  /
                </span>{' '}
              </Fragment>
            ) : null}
            {c.href === undefined ? (
              <span aria-current="page" lang={c.lang} className={cx(styles.crumb, styles.current)}>
                {c.label}
              </span>
            ) : (
              <AppLink href={c.href} lang={c.lang} className={styles.crumb}>
                {c.label}
              </AppLink>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
