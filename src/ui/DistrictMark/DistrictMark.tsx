import { cx } from '../cx.ts';
import styles from './DistrictMark.module.css';

/**
 * `district`: the hero mark (`chapter-district-ink`: teal, #53AC9A in dark); `ink`: tiles
 * (white in dark); `white`: on the teal no-photo field (both themes); `outline`: the
 * not-visited stamp, 1.5px ink edge, no fill.
 */
export type DistrictMarkTone = 'district' | 'ink' | 'white' | 'outline';

export interface DistrictMarkProps {
  /** SVG path data in a 64×64 viewBox (`DistrictCore.mark_path`, derived at build time). */
  path: string;
  /** 44 (tiles, hero identity row), 52 (stamps), 56, 96 (desktop hero), 120 (no-photo hero). */
  size?: number;
  tone?: DistrictMarkTone;
  className?: string | undefined;
}

const TONE: Record<DistrictMarkTone, string | undefined> = {
  district: styles.district,
  ink: styles.ink,
  white: styles.white,
  outline: styles.outline,
};

/** DistrictMark (DESIGN-SPEC §4.20): the district's simplified outline. Always decorative. */
export function DistrictMark({ path, size = 44, tone = 'ink', className }: DistrictMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={cx(styles.mark, TONE[tone], className)}
    >
      <path d={path} vectorEffect={tone === 'outline' ? 'non-scaling-stroke' : undefined} />
    </svg>
  );
}
