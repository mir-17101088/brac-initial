import { useLang, type Lang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { LanguageToggle } from '../LanguageToggle/index.ts';
import { Logo } from '../Logo/index.ts';
import { t } from '../strings/shell.ts';
import { AppLink } from '../TextLink/link.tsx';
import styles from './Footer.module.css';

export type FooterKey =
  | 'districts'
  | 'map'
  | 'stories'
  | 'awards'
  | 'reports'
  | 'contribute'
  | 'mine'
  | 'help'
  | 'privacy';

type MenuLabel =
  | 'menu.districts'
  | 'menu.map'
  | 'menu.stories'
  | 'menu.awards'
  | 'menu.reports'
  | 'menu.contribute'
  | 'menu.mine'
  | 'menu.help'
  | 'menu.privacy';

type ColLabel = 'footer.colPlaces' | 'footer.colStories' | 'footer.colYou' | 'footer.colHelp';

/** Desktop columns (§4.42); `wide` links appear only on desktop (the mobile board has six). */
const COLS: ReadonlyArray<{
  head: ColLabel;
  links: ReadonlyArray<{ key: FooterKey; label: MenuLabel; wide?: true }>;
}> = [
  {
    head: 'footer.colPlaces',
    links: [
      { key: 'districts', label: 'menu.districts' },
      { key: 'map', label: 'menu.map' },
    ],
  },
  {
    head: 'footer.colStories',
    links: [
      { key: 'stories', label: 'menu.stories' },
      { key: 'awards', label: 'menu.awards', wide: true },
      { key: 'reports', label: 'menu.reports', wide: true },
    ],
  },
  {
    head: 'footer.colYou',
    links: [
      { key: 'contribute', label: 'menu.contribute' },
      { key: 'mine', label: 'menu.mine', wide: true },
    ],
  },
  {
    head: 'footer.colHelp',
    links: [
      { key: 'help', label: 'menu.help' },
      { key: 'privacy', label: 'menu.privacy' },
    ],
  },
];

export interface FooterProps {
  hrefs: Readonly<Record<FooterKey, string>>;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  /** The other language's URL, when routes carry the language. */
  langHref?: string | undefined;
  /** "তথ্য হালনাগাদ: [তারিখ]", the date already formatted. */
  updated: string;
  className?: string | undefined;
}

/**
 * Footer (DESIGN-SPEC §4.42; work-designlead j5 footer). Surface-deep with on-deep text, the
 * white logo, `<nav aria-label="ফুটার">` with 44px links and the update date over a
 * --risk-divider rule. Mobile: one list of six links + the other language (the tab bar
 * follows). Desktop: a 12-column grid (logo 4, four headed link columns of 2) and the
 * LanguageToggle on the bottom row. One nav serves both (no duplicate landmarks).
 */
export function Footer({ hrefs, lang, onLangChange, langHref, updated, className }: FooterProps) {
  useLang();
  const other: Lang = lang === 'bn' ? 'en' : 'bn';
  const otherLabel = t(other === 'en' ? 'lang.en' : 'lang.bn');
  return (
    <footer className={cx(styles.footer, className)}>
      <div className={styles.grid}>
        <Logo tone="white" width={96} labelled className={styles.logo} />
        <nav aria-label={t('footer.nav')} className={styles.nav}>
          {COLS.map((col) => (
            <div key={col.head} className={styles.col}>
              <p className={styles.head}>{t(col.head)}</p>
              <ul className={styles.list}>
                {col.links.map((l) => (
                  <li key={l.key} className={cx(l.wide && styles.wide)}>
                    <AppLink href={hrefs[l.key]} className={styles.link}>
                      {t(l.label)}
                    </AppLink>
                  </li>
                ))}
                {col.head === 'footer.colHelp' ? (
                  <li className={styles.narrow}>
                    {langHref ? (
                      <AppLink
                        href={langHref}
                        lang={other}
                        hrefLang={other}
                        className={styles.link}
                        onClick={() => onLangChange(other)}
                      >
                        {otherLabel}
                      </AppLink>
                    ) : (
                      <button
                        type="button"
                        lang={other}
                        className={styles.link}
                        onClick={() => onLangChange(other)}
                      >
                        {otherLabel}
                      </button>
                    )}
                  </li>
                ) : null}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className={styles.bottom}>
        <p>{t('footer.updated', { date: updated })}</p>
        <LanguageToggle
          lang={lang}
          onChange={onLangChange}
          href={langHref}
          tone="deep"
          className={styles.toggle}
        />
      </div>
    </footer>
  );
}
