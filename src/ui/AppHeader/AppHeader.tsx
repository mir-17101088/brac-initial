import type { ReactNode } from 'react';
import { useLang, type Lang } from '../../i18n/index.ts';
import { Button } from '../Button/index.ts';
import { cx } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import { IconButton } from '../IconButton/index.ts';
import { LanguageToggle } from '../LanguageToggle/index.ts';
import { LogoLink } from '../Logo/index.ts';
import type { MenuItem, ShellUser, ThemePref } from '../MenuSheet/types.ts';
import { t } from '../strings/shell.ts';
import { AppLink } from '../TextLink/link.tsx';
import { UserMenu } from './UserMenu.tsx';
import styles from './AppHeader.module.css';

/** DESIGN-SPEC §4.1 variants (mobile). Desktop has one layout for all of them. */
export type HeaderVariant = 'home' | 'district-top' | 'district-scrolled' | 'tab-root' | 'detail';

export type DesktopNavKey = 'districts' | 'map' | 'stories' | 'mine';

/** The desktop header's nav (সব জেলা · মানচিত্র · ছবি ও গল্প · আমার দেখা), labelled from strings. */
export function desktopNavItems(hrefs: Readonly<Record<DesktopNavKey, string>>): MenuItem[] {
  const label: Record<DesktopNavKey, string> = {
    districts: t('menu.districts'),
    map: t('menu.map'),
    stories: t('menu.stories'),
    mine: t('menu.mine'),
  };
  return (['districts', 'map', 'stories', 'mine'] as const).map((key) => ({
    key,
    label: label[key],
    href: hrefs[key],
  }));
}

export interface AppHeaderDesktop {
  /** The nav links (see `desktopNavItems`). */
  nav: readonly MenuItem[];
  /** The current link's key: ink, a 3px bottom bar, `aria-current="page"`. */
  current?: string | undefined;
  /** The compact search (320×44); omitted on Home. */
  search?: ReactNode;
  contributeHref: string;
  /** The other language's URL for the toggle, if routes carry the language. */
  langHref?: string | undefined;
  onLangChange: (lang: Lang) => void;
  /** Signed in: the avatar button and UserMenu. */
  user?: ShellUser | null | undefined;
  profileHref?: string;
  submissionsHref?: string;
  reviewCount?: number | undefined;
  reviewHref?: string;
  onSignOut?: (() => void) | undefined;
  theme: ThemePref;
  onThemeChange: (theme: ThemePref) => void;
}

export interface AppHeaderProps {
  variant: HeaderVariant;
  lang: Lang;
  /** A 1px rule-light bottom edge (the page has scrolled). `district-scrolled` implies it. */
  scrolled?: boolean;
  /** District pages on scroll-down: translateY(-100%), 200ms. */
  hidden?: boolean;
  homeHref?: string;
  /** Back link (district and detail variants), "পেছনে". */
  backHref?: string;
  /** Menu button (home, tab-root): opens the MenuSheet. */
  onMenu?: () => void;
  /** Share button (district and detail variants). */
  onShare?: () => void;
  /** Search link (district variants). */
  searchHref?: string;
  /** District variants: the name that crossfades in for the logo. */
  districtName?: string;
  /** Opens the district switcher (`aria-haspopup="dialog"`). */
  onDistrict?: () => void;
  /** The switcher dialog's id, for `aria-controls`. */
  districtControls?: string | undefined;
  /** Detail variant: one-line title (ellipsis). */
  title?: string;
  /** The desktop (≥1024) layout. Without it the mobile bar is shown at every width. */
  desktop?: AppHeaderDesktop | undefined;
  className?: string | undefined;
}

/**
 * AppHeader (DESIGN-SPEC §4.1; work-g8 `dheader`). Mobile: 56px sticky bar in five variants,
 * a rule-light bottom edge once scrolled, hidden by translateY(-100%) on district pages, and
 * the logo ↔ district-name crossfade (160ms opacity). Desktop (≥1024, when `desktop` is
 * given): 72px, padding 0 64, logo 96×32, the main nav, then search, LanguageToggle,
 * "তথ্য দিন" and the avatar + UserMenu. The two layouts swap by media query.
 */
export function AppHeader({
  variant,
  lang,
  scrolled = false,
  hidden = false,
  homeHref = '/',
  backHref = '/',
  onMenu,
  onShare,
  searchHref = '/search',
  districtName,
  onDistrict,
  districtControls,
  title,
  desktop,
  className,
}: AppHeaderProps) {
  useLang();
  const district = variant === 'district-top' || variant === 'district-scrolled';
  const swapped = variant === 'district-scrolled';
  const back = district || variant === 'detail';
  const ruled = scrolled || swapped;

  const menu = onMenu ? (
    <IconButton icon="menu" label={t('header.menu')} aria-haspopup="dialog" onClick={onMenu} />
  ) : null;
  const share = onShare ? (
    <IconButton icon="share" label={t('header.share')} onClick={onShare} />
  ) : null;

  return (
    <header
      className={cx(
        styles.header,
        ruled && styles.scrolled,
        hidden && styles.hidden,
        desktop && styles.withDesktop,
        className,
      )}
    >
      <div className={styles.bar}>
        {back ? <IconButton icon="back" label={t('header.back')} href={backHref} /> : null}

        {variant === 'home' ? (
          <LogoLink href={homeHref} width={90} className={styles.logoHome} />
        ) : null}
        {variant === 'tab-root' ? (
          <LogoLink href={homeHref} width={72} className={styles.logoRoot} />
        ) : null}

        {district ? (
          <div className={styles.swap} data-swapped={swapped ? 'true' : 'false'}>
            <span className={styles.swapLogo} aria-hidden={swapped ? true : undefined}>
              <LogoLink
                href={homeHref}
                width={72}
                className={styles.logoDistrict}
                tabIndex={swapped ? -1 : undefined}
              />
            </span>
            {districtName ? (
              <button
                type="button"
                className={cx(styles.district, 'tap')}
                aria-haspopup="dialog"
                aria-controls={districtControls}
                aria-hidden={swapped ? undefined : true}
                tabIndex={swapped ? undefined : -1}
                onClick={onDistrict}
              >
                {districtName} <span className="vh">{t('header.district')}</span>
                <Glyph name="chev-d" size={16} />
              </button>
            ) : null}
          </div>
        ) : null}

        {variant === 'detail' && title ? <p className={styles.title}>{title}</p> : null}

        <span className={styles.flex} />

        {district || variant === 'detail' ? share : null}
        {district ? (
          <IconButton icon="search" label={t('header.search')} href={searchHref} />
        ) : null}
        {variant === 'home' || variant === 'tab-root' ? menu : null}
      </div>

      {desktop ? (
        <div className={styles.desk}>
          <LogoLink href={homeHref} width={96} className={styles.logoDesk} />
          <nav aria-label={t('header.nav')}>
            <ul className={styles.nav}>
              {desktop.nav.map((item) => {
                const here = item.key === desktop.current;
                return (
                  <li key={item.key}>
                    <AppLink
                      href={item.href}
                      className={cx(styles.navLink, here && styles.navCurrent)}
                      aria-current={here ? 'page' : undefined}
                    >
                      {item.label}
                    </AppLink>
                  </li>
                );
              })}
            </ul>
          </nav>
          <span className={styles.flex} />
          {desktop.search}
          <LanguageToggle lang={lang} onChange={desktop.onLangChange} href={desktop.langHref} />
          <Button variant="secondary" size="header" href={desktop.contributeHref}>
            {t('header.contribute')}
          </Button>
          {desktop.user ? (
            <UserMenu
              user={desktop.user}
              lang={lang}
              profileHref={desktop.profileHref ?? '/profile'}
              submissionsHref={desktop.submissionsHref ?? '/me/submissions'}
              reviewCount={desktop.reviewCount}
              reviewHref={desktop.reviewHref ?? '/review'}
              onSignOut={desktop.onSignOut}
              theme={desktop.theme}
              onThemeChange={desktop.onThemeChange}
            />
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
