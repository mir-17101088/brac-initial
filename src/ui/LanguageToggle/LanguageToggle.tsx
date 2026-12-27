import { useLang, type Lang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { t } from '../strings/shell.ts';
import { AppLink } from '../TextLink/link.tsx';
import styles from './LanguageToggle.module.css';

export interface LanguageToggleProps {
  /** The current language: shown as text with `aria-current="true"`. */
  lang: Lang;
  /** Switch to the other language (keeps the scroll position: no navigation needed). */
  onChange: (lang: Lang) => void;
  /** The other language's URL, when there is one: a link with `hreflang` instead of a button. */
  href?: string | undefined;
  /** `deep`: on the footer (on-deep text). */
  tone?: 'default' | 'deep';
  className?: string | undefined;
}

const NAME: Record<Lang, 'lang.bn' | 'lang.en'> = { bn: 'lang.bn', en: 'lang.en' };

/**
 * LanguageToggle (DESIGN-SPEC §4.6; work-g8 `langtog`): the current language as plain text
 * (`aria-current="true"`), a "|" mark, then the other language as a 44px link or button
 * with its own `lang`. 15/1/600. Header (desktop) and footer; the menu uses the
 * SegmentedControl instead.
 */
export function LanguageToggle({
  lang,
  onChange,
  href,
  tone = 'default',
  className,
}: LanguageToggleProps) {
  useLang();
  const other: Lang = lang === 'bn' ? 'en' : 'bn';
  const label = t(NAME[other]);
  return (
    <div
      role="group"
      aria-label={t('lang.group')}
      className={cx(styles.toggle, tone === 'deep' && styles.deep, className)}
    >
      <span aria-current="true" lang={lang}>
        {t(NAME[lang])}
      </span>
      <span aria-hidden="true" className={styles.sep}>
        |
      </span>
      {href ? (
        <AppLink
          href={href}
          lang={other}
          hrefLang={other}
          className={styles.other}
          onClick={() => onChange(other)}
        >
          {label}
        </AppLink>
      ) : (
        <button type="button" lang={other} className={styles.other} onClick={() => onChange(other)}>
          {label}
        </button>
      )}
    </div>
  );
}
