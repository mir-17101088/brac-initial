import { useEffect, useId, useRef, useState } from 'react';
import { useLang, type Lang } from '../../i18n/index.ts';
import { formatNumber } from '../../lib/format/index.ts';
import { cx } from '../cx.ts';
import type { ShellUser, ThemePref } from '../MenuSheet/types.ts';
import { SegmentedControl } from '../SegmentedControl/index.ts';
import { t } from '../strings/shell.ts';
import { AppLink } from '../TextLink/link.tsx';
import styles from './UserMenu.module.css';

export interface UserMenuProps {
  user: ShellUser;
  lang: Lang;
  profileHref?: string;
  submissionsHref?: string;
  /** Reviewers only: the review row with its count. Undefined = no row. */
  reviewCount?: number | undefined;
  reviewHref?: string;
  onSignOut?: (() => void) | undefined;
  theme: ThemePref;
  onThemeChange: (theme: ThemePref) => void;
  className?: string | undefined;
}

/**
 * Avatar button + UserMenu (DESIGN-SPEC §4.43; work-g8 `avatar`/`usermenu`). A disclosure,
 * not `role="menu"`: the panel holds a radiogroup (the theme control). The button carries
 * `aria-expanded` and, only while the panel is in the DOM, `aria-controls`. Esc or a click
 * outside closes; focus returns to the avatar. Opens with opacity + translateY(-4px), 160ms.
 */
export function UserMenu({
  user,
  lang,
  profileHref = '/profile',
  submissionsHref = '/me/submissions',
  reviewCount,
  reviewHref = '/review',
  onSignOut,
  theme,
  onThemeChange,
  className,
}: UserMenuProps) {
  useLang();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // While open: a click outside closes (focus goes back to the avatar unless the click
  // focused something), Esc closes and returns focus, and tabbing out of the widget closes
  // it (a disclosure is not modal). Native listeners: the wrapper is not interactive.
  useEffect(() => {
    const el = root.current;
    if (!open || !el) return;
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Node && el.contains(e.target)) return;
      setOpen(false);
      const active = document.activeElement;
      if (!active || active === document.body) button.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const inside = el.contains(document.activeElement);
      setOpen(false);
      if (inside) {
        e.stopPropagation();
        button.current?.focus();
      }
    };
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget;
      if (next instanceof Node && !el.contains(next)) setOpen(false);
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    el.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey);
      el.removeEventListener('focusout', onFocusOut);
    };
  }, [open]);

  return (
    <div ref={root} className={cx(styles.root, className)}>
      <button
        ref={button}
        type="button"
        className={cx(styles.avatarButton, 'tap')}
        aria-label={t('header.account')}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={styles.avatar} aria-hidden="true">
          {user.initials}
        </span>
      </button>
      {open ? (
        <div id={panelId} className={styles.panel}>
          <div className={styles.who}>
            <p className={styles.name}>{user.name}</p>
            <p className="meta">{t('menu.userMeta', { pin: user.pin, role: user.role })}</p>
          </div>
          <nav aria-label={t('header.account')}>
            <ul className={styles.rows}>
              <li>
                <AppLink href={profileHref} className={cx(styles.row, 'inset')}>
                  {t('menu.profile')}
                </AppLink>
              </li>
              <li>
                <AppLink href={submissionsHref} className={cx(styles.row, 'inset')}>
                  {t('menu.submissions')}
                </AppLink>
              </li>
              {reviewCount !== undefined ? (
                <li>
                  <AppLink href={reviewHref} className={cx(styles.row, 'inset')}>
                    {t('menu.review')}
                    <span className={styles.badge} aria-hidden="true">
                      {formatNumber(reviewCount, lang)}
                    </span>{' '}
                    <span className="vh">
                      {t('menu.reviewPending', { n: formatNumber(reviewCount, lang) })}
                    </span>
                  </AppLink>
                </li>
              ) : null}
              {onSignOut ? (
                <li>
                  <button
                    type="button"
                    className={cx(styles.row, 'inset')}
                    onClick={() => {
                      setOpen(false);
                      onSignOut();
                    }}
                  >
                    {t('menu.signOut')}
                  </button>
                </li>
              ) : null}
            </ul>
          </nav>
          <div className={styles.theme}>
            <p className={cx('lbl', styles.lbl)}>{t('menu.theme')}</p>
            <SegmentedControl<ThemePref>
              label={t('menu.theme')}
              value={theme}
              onChange={onThemeChange}
              options={[
                { value: 'system', label: t('theme.system') },
                { value: 'light', label: t('theme.light') },
                { value: 'dark', label: t('theme.dark') },
              ]}
            />
            <p className={cx('meta', styles.note)}>{t('theme.systemNote')}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
