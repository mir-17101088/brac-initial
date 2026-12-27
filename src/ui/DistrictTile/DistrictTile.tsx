import type { ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { DistrictMark } from '../DistrictMark/index.ts';
import { t } from '../strings/content.ts';
import { AppLink } from '../TextLink/index.ts';
import styles from './DistrictTile.module.css';

export interface DistrictTileProps {
  href: string;
  /** The district name in the UI language. */
  name: string;
  markPath: string;
  /** BRAC branches: "৩৫টি শাখা". Omit to show no count. */
  branches?: number | undefined;
  /** Replaces the branch line (e.g. "৪টি উপজেলা"). */
  meta?: ReactNode;
  /** The district being viewed: 2px ink edge and `aria-current="page"`. */
  current?: boolean;
  /** In a neighbour rail: 108px wide. */
  rail?: boolean;
  className?: string | undefined;
}

/**
 * DistrictTile (DESIGN-SPEC §4.20, Jatra §10.6): an index or neighbour tile, `<a class="tap">`
 * min-height 112, 1px `rule` edge, mark 44 ink, name 15/1.4/600, the branch count 14/500
 * ink-muted. Hover: ink edge + underlined name. Current: 2px ink edge, `aria-current`.
 */
export function DistrictTile({
  href,
  name,
  markPath,
  branches,
  meta,
  current = false,
  rail = false,
  className,
}: DistrictTileProps) {
  useLang();
  const line =
    meta ??
    (branches === undefined
      ? null
      : t(branches === 1 ? 'tile.branchesOne' : 'tile.branches', { n: branches }));
  return (
    <AppLink
      href={href}
      aria-current={current ? 'page' : undefined}
      className={cx(styles.tile, 'tap', current && styles.current, rail && styles.rail, className)}
    >
      <DistrictMark path={markPath} size={44} tone="ink" />
      <span className={styles.name}>{name}</span>
      {/* Flex ignores the space; accessible names keep "রাজবাড়ী ৩৫টি শাখা" apart. */}
      {line !== null && line !== undefined ? (
        <>
          {' '}
          <span className={styles.count}>{line}</span>
        </>
      ) : null}
    </AppLink>
  );
}
