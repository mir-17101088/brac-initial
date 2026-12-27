import { useRef } from 'react';
import { useLang, type Lang } from '../../i18n/index.ts';
import { formatNumber } from '../../lib/format/index.ts';
import { Button } from '../Button/index.ts';
import { cx } from '../cx.ts';
import { Dialog } from '../Dialog/index.ts';
import { Glyph } from '../icons/index.ts';
import { IconButton } from '../IconButton/index.ts';
import { LogoLink } from '../Logo/index.ts';
import { SegmentedControl } from '../SegmentedControl/index.ts';
import { t } from '../strings/shell.ts';
import { Switch } from '../Switch/index.ts';
import { AppLink } from '../TextLink/link.tsx';
import { TextLink } from '../TextLink/index.ts';
import type { MenuItem, ShellUser, ThemePref } from './types.ts';
import styles from './MenuSheet.module.css';

export type MenuKey =
  'home' | 'districts' | 'map' | 'stories' | 'awards' | 'reports' | 'contribute' | 'submissions';

/** The board's rows in order (work-g1 menu), labelled from the shell strings. */
export function menuItems(hrefs: Readonly<Record<MenuKey, string>>): MenuItem[] {
  const keys: MenuKey[] = [
    'home',
    'districts',
    'map',
    'stories',
    'awards',
    'reports',
    'contribute',
    'submissions',
  ];
  return keys.map((key) => ({ key, label: t(`menu.${key}`), href: hrefs[key] }));
}

export interface MenuSheetProps {
  open: boolean;
  onClose: () => void;
  /** Signed in: the user block. Null: no user block. */
  user: ShellUser | null;
  profileHref?: string;
  /** The rows (see `menuItems`). */
  items: readonly MenuItem[];
  /** The current row's key: `aria-current="page"`, weight 700. */
  current?: string | undefined;
  /** Reviewers only: the review row with its badge. Undefined = no row (capability check). */
  reviewCount?: number | undefined;
  reviewHref?: string;
  helpHref: string;
  privacyHref: string;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  theme: ThemePref;
  onThemeChange: (theme: ThemePref) => void;
  dataSaver: boolean;
  onDataSaverChange: (on: boolean) => void;
  onSignOut?: (() => void) | undefined;
  /** "তথ্য হালনাগাদ: [তারিখ]", already formatted. */
  updated: string;
}

/**
 * MenuSheet (DESIGN-SPEC §4.3, §9.5; work-g1 menu board): a modal dialog sliding in from the
 * right (240ms; close 200ms exit), surface-raised, no scrim, full height. It covers the tab
 * bar (top layer; logged). Tablet: max 420 wide with a 1px ink left edge. Focus starts on
 * the close button; Esc closes; focus returns to the menu button. All state is in props.
 */
export function MenuSheet({
  open,
  onClose,
  user,
  profileHref = '/profile',
  items,
  current,
  reviewCount,
  reviewHref = '/review',
  helpHref,
  privacyHref,
  lang,
  onLangChange,
  theme,
  onThemeChange,
  dataSaver,
  onDataSaverChange,
  onSignOut,
  updated,
}: MenuSheetProps) {
  useLang();
  const close = useRef<HTMLButtonElement>(null);
  const rows: MenuItem[] = [...items];
  if (reviewCount !== undefined)
    rows.push({ key: 'review', label: t('menu.review'), href: reviewHref });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      initialFocus={close}
      exitMs={200}
      aria-labelledby="menu-title"
      className={styles.layer}
    >
      <div className={styles.panel}>
        <div className={styles.top}>
          <LogoLink width={72} className={styles.logo} />
          <IconButton ref={close} icon="close" label={t('sheet.close')} onClick={onClose} />
        </div>
        <h2 id="menu-title" className="vh">
          {t('menu.title')}
        </h2>

        {user ? (
          <div className={styles.user}>
            <span className={styles.avatar} aria-hidden="true">
              {user.initials}
            </span>
            <div className={styles.who}>
              <p className={styles.name}>{user.name}</p>
              <p className="meta">{t('menu.userMeta', { pin: user.pin, role: user.role })}</p>
              <TextLink href={profileHref} small icon="arrow">
                {t('menu.profile')}
              </TextLink>
            </div>
          </div>
        ) : null}

        <nav aria-label={t('menu.nav')}>
          <ul className={styles.rows}>
            {rows.map((r) => {
              const here = r.key === current;
              return (
                <li key={r.key}>
                  <AppLink
                    href={r.href}
                    className={cx(styles.row, here && styles.current, 'tap')}
                    aria-current={here ? 'page' : undefined}
                  >
                    <span className={styles.rowLabel}>{r.label}</span>
                    {r.key === 'review' && reviewCount !== undefined ? (
                      <>
                        <span className={styles.badge} aria-hidden="true">
                          {formatNumber(reviewCount, lang)}
                        </span>
                        {/* The space sits outside the vh span: accessible-name maths trims
                            each child's text, so it would be lost inside. */}{' '}
                        <span className="vh">
                          {t('menu.reviewPending', { n: formatNumber(reviewCount, lang) })}
                        </span>
                      </>
                    ) : null}
                    <Glyph name="chev-r" size={20} />
                  </AppLink>
                </li>
              );
            })}
          </ul>
          <ul className={styles.secondary}>
            <li>
              <AppLink href={helpHref} className={styles.minor}>
                {t('menu.help')}
              </AppLink>
            </li>
            <li>
              <AppLink href={privacyHref} className={styles.minor}>
                {t('menu.privacy')}
              </AppLink>
            </li>
          </ul>
        </nav>

        <div className={styles.settings}>
          <div>
            <p className={cx('lbl', styles.lbl)}>{t('menu.language')}</p>
            <SegmentedControl<Lang>
              label={t('menu.language')}
              value={lang}
              onChange={onLangChange}
              options={[
                { value: 'bn', label: t('lang.bn'), lang: 'bn' },
                { value: 'en', label: t('lang.en'), lang: 'en' },
              ]}
            />
          </div>
          <div>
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
          </div>
          <Switch
            label={t('menu.dataSaver')}
            meta={t('menu.dataSaverMeta')}
            checked={dataSaver}
            onCheckedChange={onDataSaverChange}
          />
        </div>

        <div className={styles.foot}>
          {onSignOut ? (
            <Button variant="secondary" full onClick={onSignOut}>
              {t('menu.signOut')}
            </Button>
          ) : null}
          <p className={cx('meta', styles.updated)}>{t('menu.updated', { date: updated })}</p>
        </div>
      </div>
    </Dialog>
  );
}
