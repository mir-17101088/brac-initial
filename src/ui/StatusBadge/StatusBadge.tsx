import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { Glyph, type GlyphName } from '../icons/index.ts';
import { t } from '../strings/primitives.ts';
import styles from './StatusBadge.module.css';

/** API `SubmissionStatus` plus the review queue's `overdue`. */
export type BadgeStatus =
  | 'draft'
  | 'submitted'
  | 'in_review'
  | 'returned'
  | 'approved'
  | 'rejected'
  | 'withdrawn'
  | 'overdue';

const GLYPH: Record<BadgeStatus, GlyphName | '!' | null> = {
  draft: null,
  submitted: 'clock',
  in_review: 'clock',
  returned: 'return',
  approved: 'check',
  rejected: 'close',
  withdrawn: null,
  overdue: '!',
};

// The token family per status (submitted and in_review share "pending").
const TONE: Record<BadgeStatus, string | undefined> = {
  draft: styles.draft,
  submitted: styles.pending,
  in_review: styles.pending,
  returned: styles.returned,
  approved: styles.approved,
  rejected: styles.rejected,
  withdrawn: styles.withdrawn,
  overdue: styles.overdue,
};

export interface StatusBadgeProps {
  status: BadgeStatus;
  className?: string | undefined;
}

/**
 * StatusBadge (DESIGN-SPEC §4.40, §10.2.6): states differ by fill, edge and glyph, never hue.
 * Colours come from the `--status-<state>-*` tokens, so both themes follow.
 */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  useLang();
  const g = GLYPH[status];
  return (
    <span className={cx(styles.badge, TONE[status], className)}>
      {g === '!' ? (
        <span aria-hidden="true" className={styles.bang}>
          !
        </span>
      ) : g ? (
        <Glyph name={g} size={14} />
      ) : null}
      {t(`status.${status}`)}
    </span>
  );
}
