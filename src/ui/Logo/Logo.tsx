import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { t } from '../strings/shell.ts';
import { AppLink } from '../TextLink/link.tsx';
import { LOGO_PATH, LOGO_VIEWBOX } from './logoPath.ts';
import styles from './Logo.module.css';

export interface LogoProps {
  /** Rendered width in px; the height follows the 3:1 artwork (72 menu, 90 footer, 96 desktop). */
  width?: number;
  /**
   * `brand` (default): magenta in light, white in dark. `white`: on surface-deep (footer).
   */
  tone?: 'brand' | 'white';
  /**
   * Standalone (not inside a labelled link): the SVG carries `role="img"` and the name
   * "ব্র্যাক". Default false: decorative, the parent link names it.
   */
  labelled?: boolean;
  className?: string | undefined;
}

/**
 * The BRAC logo as one inline SVG in `currentColor` (logged decision: one file themed by
 * token instead of two `<img>` swaps; no request, no flash on theme change).
 */
export function Logo({ width = 72, tone = 'brand', labelled = false, className }: LogoProps) {
  useLang();
  const height = Math.round((width * 78.141) / 235.23);
  return (
    <svg
      className={cx(styles.logo, tone === 'white' && styles.white, className)}
      viewBox={LOGO_VIEWBOX}
      width={width}
      height={height}
      focusable="false"
      {...(labelled
        ? { role: 'img', 'aria-label': t('logo.name') }
        : { 'aria-hidden': true as const })}
    >
      <path d={LOGO_PATH} />
    </svg>
  );
}

export interface LogoLinkProps extends LogoProps {
  /** Default `/`. */
  href?: string;
  /** -1 while the header's crossfade hides the logo (district-scrolled). */
  tabIndex?: number | undefined;
}

/** The logo as the home link ("ব্র্যাক হোম"), 44px tall hit area. */
export function LogoLink({ href = '/', className, tabIndex, ...logo }: LogoLinkProps) {
  useLang();
  return (
    <AppLink
      href={href}
      className={cx(styles.link, className)}
      aria-label={t('logo.home')}
      tabIndex={tabIndex}
    >
      <Logo {...logo} labelled={false} />
    </AppLink>
  );
}
