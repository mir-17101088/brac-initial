import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { formatCount, formatDate, formatNumber } from '../../lib/format/index.ts';
import { cx } from '../cx.ts';
import { DistrictMark } from '../DistrictMark/index.ts';
import { DistrictName, type NameFit } from '../DistrictName/index.ts';
import { Odometer } from '../Odometer/index.ts';
import { StatTriplet, type StatItem } from '../Stats/index.ts';
import { t } from '../strings/content.ts';
import { TextLink } from '../TextLink/index.ts';
import styles from './DistrictHero.module.css';

export interface DistrictHeroStats {
  upazilas: number;
  branches: number;
  /** Derived (sum of upazila areas, rounded): shown as an estimate, "~৩,০২৯". */
  areaKm2: number;
}

export interface DistrictHeroProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** The district name in the UI language. */
  name: string;
  /** `name_fit.bn` or `name_fit.en` for that language. */
  nameFit?: NameFit | null | undefined;
  /** `mark_path` (64×64). */
  markPath: string;
  /** The division link ("ঢাকা বিভাগ" → AllDistricts with the division open). */
  division?: { label: string; href: string } | undefined;
  /** CSV 1; null while the district is "content coming". */
  tagline?: ReactNode;
  /**
   * The hero photo (the feature's `<picture>`/`<img>`, 3:4 crop on mobile). Null: the teal
   * field with the white district mark at 120px.
   */
  photo?: ReactNode;
  /** The "গিয়েছি" toggle (a Chip owned by the feature: it calls the API). */
  visited?: ReactNode;
  /** Desktop only: the intro paragraph above the stats (BV-28). */
  intro?: ReactNode;
  /** Upazilas, BRAC branches (magenta, odometer), area. Null hides the triplet. */
  stats?: DistrictHeroStats | null | undefined;
  /** Rolls the branch odometer once per session per key, e.g. `district:${id}`. */
  odometerKey?: string | undefined;
  /** ISO date-time: "সর্বশেষ হালনাগাদ: …". */
  updatedAt?: string | null | undefined;
  /** Pending markers etc. for single cells (features pass `pendingProps` class names). */
  statClassNames?: Partial<Record<keyof DistrictHeroStats, string>> | undefined;
}

/**
 * DistrictHero (DESIGN-SPEC §4.8a, Jatra §10.6 / DistrictA board). Mobile: the 3:4 photo
 * full bleed, then the identity block overlapping it by 40px (surface ground, the photo
 * shows 24px at the right): mark 44 + division link, the fitted h1, the tagline (`lead`),
 * the "গিয়েছি" toggle, the stat triplet (branch count magenta with the odometer) and the
 * update date. Desktop: text column at the left, photo 58% at the right, mark 96 above the
 * name, the intro paragraph above the stats.
 */
export function DistrictHero({
  name,
  nameFit,
  markPath,
  division,
  tagline,
  photo,
  visited,
  intro,
  stats,
  odometerKey,
  updatedAt,
  statClassNames,
  className,
  ...rest
}: DistrictHeroProps) {
  const lang = useLang();
  const items: StatItem[] = stats
    ? [
        {
          id: 'upazilas',
          label: t('hero.upazilas'),
          value: formatCount(stats.upazilas, lang),
          className: statClassNames?.upazilas,
        },
        {
          id: 'branches',
          label: t('hero.branches'),
          value: <Odometer text={formatCount(stats.branches, lang)} sessionKey={odometerKey} />,
          brac: true,
          className: statClassNames?.branches,
        },
        {
          id: 'areaKm2',
          label: t('hero.area'),
          value: `~${formatNumber(stats.areaKm2, lang, { maxFraction: 0 })}`,
          className: statClassNames?.areaKm2,
        },
      ]
    : [];
  const hasPhoto = photo !== undefined && photo !== null;

  return (
    <div {...rest} className={cx(styles.hero, className)}>
      <div className={cx('ratio', 'ratio-3x4', styles.photo, !hasPhoto && styles.noPhoto)}>
        {hasPhoto ? (
          photo
        ) : (
          <div className={styles.field}>
            <DistrictMark path={markPath} tone="white" size={120} />
          </div>
        )}
      </div>
      <div className={styles.identity}>
        <div className={styles.idRow}>
          <DistrictMark path={markPath} tone="district" size={44} className={styles.mark} />
          {division ? (
            <TextLink small href={division.href} className={styles.division}>
              {division.label}
            </TextLink>
          ) : null}
        </div>
        <DistrictName name={name} fit={nameFit} className={styles.name} />
        {tagline !== undefined && tagline !== null ? (
          <p className={styles.tagline}>{tagline}</p>
        ) : null}
        {intro !== undefined && intro !== null ? <div className={styles.intro}>{intro}</div> : null}
        {visited !== undefined && visited !== null ? (
          <div className={styles.visited}>{visited}</div>
        ) : null}
        {items.length > 0 ? <StatTriplet items={items} className={styles.stats} /> : null}
        {updatedAt ? (
          <p className={cx('lbl', styles.updated)}>
            {t('hero.updated', { date: formatDate(updatedAt, lang) })}
          </p>
        ) : null}
      </div>
    </div>
  );
}
