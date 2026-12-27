import { useLang, type Lang } from '../../i18n/index.ts';
import { formatNumber } from '../../lib/format/index.ts';
import { cx } from '../cx.ts';
import { Glyph, type GlyphName } from '../icons/index.ts';
import { t } from '../strings/shell.ts';
import { AppLink } from '../TextLink/link.tsx';
import styles from './TabBar.module.css';

export type TabKey = 'home' | 'search' | 'map' | 'mine';

const TABS: ReadonlyArray<{
  key: TabKey;
  glyph: GlyphName;
  label: 'tab.home' | 'tab.search' | 'tab.map' | 'tab.mine';
}> = [
  { key: 'home', glyph: 'home', label: 'tab.home' },
  { key: 'search', glyph: 'search', label: 'tab.search' },
  { key: 'map', glyph: 'map', label: 'tab.map' },
  { key: 'mine', glyph: 'flag', label: 'tab.mine' },
];

export interface TabBarProps {
  hrefs: Readonly<Record<TabKey, string>>;
  /** The current tab: ink, weight 600, the top bar, `aria-current="page"`. */
  current?: TabKey | undefined;
  /** Optional counts (e.g. returned submissions on আমার দেখা): a 20px badge + vh "nটি নতুন". */
  badges?: Partial<Record<TabKey, number>> | undefined;
  lang: Lang;
  className?: string | undefined;
}

/**
 * TabBar (DESIGN-SPEC §4.2): `<nav aria-label="প্রধান">` fixed to the bottom, 64px + the safe
 * area, surface-raised with a 1px rule-light top and --elev-float. Four equal cells; hidden at
 * ≥1024 (the desktop header carries the nav). Pages pad their bottom by --tabbar-height.
 */
export function TabBar({ hrefs, current, badges, lang, className }: TabBarProps) {
  useLang();
  return (
    <nav aria-label={t('tab.nav')} className={cx(styles.bar, className)}>
      <ul className={styles.list}>
        {TABS.map((tab) => {
          const here = tab.key === current;
          const n = badges?.[tab.key];
          return (
            <li key={tab.key} className={styles.cell}>
              <AppLink
                href={hrefs[tab.key]}
                className={cx(styles.tab, here && styles.current, 'inset', 'tap')}
                aria-current={here ? 'page' : undefined}
              >
                <Glyph name={tab.glyph} size={24} />
                {t(tab.label)}
                {n !== undefined && n > 0 ? (
                  <>
                    <span className={styles.badge} aria-hidden="true">
                      {formatNumber(n, lang)}
                    </span>{' '}
                    <span className="vh">{t('tab.new', { n: formatNumber(n, lang) })}</span>
                  </>
                ) : null}
              </AppLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
