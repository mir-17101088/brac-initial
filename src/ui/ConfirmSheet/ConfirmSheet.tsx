import { useRef, type ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { BottomSheet } from '../BottomSheet/index.ts';
import { Button } from '../Button/index.ts';
import { t } from '../strings/shell.ts';
import styles from './ConfirmSheet.module.css';

export interface ConfirmSheetProps {
  open: boolean;
  /** "ফিরে যান", Esc or a tap above the sheet. */
  onClose: () => void;
  /** A question, e.g. "এই প্রস্তাবটি বাতিল করবেন?". */
  title: ReactNode;
  body?: ReactNode;
  /** The explicit verb ("বাতিল করুন", "অনুমতি দিন"); never "ঠিক আছে". */
  confirmLabel: string;
  onConfirm: () => void;
  /** Default "ফিরে যান". */
  cancelLabel?: string | undefined;
  /** The confirm action is running: the primary shows its spinner. */
  busy?: boolean;
}

/**
 * ConfirmSheet (DESIGN-SPEC §4.24): a modal, content-height sheet. Subheading title, body
 * 18/1.6, then the actions stacked full width with gap 8: primary (the explicit verb) first,
 * secondary "ফিরে যান" second. Focus starts on the secondary, so a stray Enter backs out.
 */
export function ConfirmSheet({
  open,
  onClose,
  title,
  body,
  confirmLabel,
  onConfirm,
  cancelLabel,
  busy = false,
}: ConfirmSheetProps) {
  useLang();
  const back = useRef<HTMLButtonElement>(null);
  return (
    <BottomSheet modal open={open} onClose={onClose} title={title} snaps={null} initialFocus={back}>
      {body ? <div className={styles.body}>{body}</div> : null}
      <div className={styles.actions}>
        <Button variant="primary" full loading={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button ref={back} variant="secondary" full onClick={onClose}>
          {cancelLabel ?? t('confirm.back')}
        </Button>
      </div>
    </BottomSheet>
  );
}

export interface SessionExpiredSheetProps {
  /** Driven by the auth state: the sheet closes itself when this turns false (F5). */
  open: boolean;
  /** A draft is kept locally: say so instead of "you will come back here". */
  hasDraft?: boolean;
  onSignIn: () => void;
  /** The sign-in is starting (redirect pending). */
  busy?: boolean;
}

function ignore() {
  /* Not dismissible: only signing in (open turning false) closes it. */
}

/**
 * SessionExpiredSheet (§4.24, F5): not dismissible (no tap above, no Esc). One action,
 * "আবার সাইন ইন করুন". Focus starts on the heading so the title is read first.
 */
export function SessionExpiredSheet({
  open,
  hasDraft = false,
  onSignIn,
  busy = false,
}: SessionExpiredSheetProps) {
  useLang();
  return (
    <BottomSheet
      modal
      open={open}
      onClose={ignore}
      dismissible={false}
      title={t('session.title')}
      snaps={null}
    >
      <div className={styles.body}>
        <p>{hasDraft ? t('session.bodyDraft') : t('session.body')}</p>
      </div>
      <div className={styles.actions}>
        <Button variant="primary" full icon="arrow-r" loading={busy} onClick={onSignIn}>
          {t('session.signIn')}
        </Button>
      </div>
    </BottomSheet>
  );
}
