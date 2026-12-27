import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { t } from '../strings/shell.ts';
import { dismissToast, getToast, subscribeToast } from './store.ts';
import styles from './Toast.module.css';

/** Time on screen: 4s, 8s with an action (§4.29). */
export const TOAST_MS = 4000;
export const TOAST_ACTION_MS = 8000;
/** The exit fade (--dur-toast-out). */
export const TOAST_OUT_MS = 150;

export type ToastKey =
  | 'addressCopied'
  | 'linkCopied'
  | 'visited'
  | 'submitted'
  | 'download'
  | 'queued'
  | 'offlineAction'
  | 'offline'
  | 'online'
  | 'locateOff'
  | 'outsideBd'
  | 'alreadyReviewed';

/** The catalogue text for a toast (work-g6 state 6), in the current language. */
export function toastText(key: ToastKey): string {
  return t(`toast.${key}`);
}

/** "ফিরিয়ে নিন", the usual action label. */
export function undoLabel(): string {
  return t('toast.undo');
}

/**
 * ToastRegion (DESIGN-SPEC §4.29; work-g6 state 6): mount once at the app root. The region is
 * always in the DOM (`role="status"`, polite) and the toast's text is swapped into it, so
 * screen readers announce each one. Fixed 16px above the tab bar (desktop: bottom 24,
 * centred, max 480). Enter: opacity + translateY(16px), 200ms; exit: opacity, 150ms. The
 * timer pauses while the pointer or focus is on the toast (WCAG 2.2.1).
 */
export function ToastRegion() {
  useLang();
  const toast = useSyncExternalStore(subscribeToast, getToast, getToast);
  const [leaving, setLeaving] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const stop = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };
  const start = () => {
    stop();
    if (!toast) return;
    const id = toast.id;
    timer.current = window.setTimeout(
      () => setLeaving(id),
      toast.action ? TOAST_ACTION_MS : TOAST_MS,
    );
  };
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });

  // A new toast: (re)start its timer.
  useEffect(() => {
    if (!toast) return undefined;
    startRef.current();
    return stop;
  }, [toast]);

  // Leaving: fade, then remove.
  useEffect(() => {
    if (leaving === null) return undefined;
    const id = window.setTimeout(() => {
      dismissToast(leaving);
      setLeaving(null);
    }, TOAST_OUT_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);

  return (
    <div role="status" aria-live="polite" className={styles.region}>
      {toast ? (
        <div
          key={toast.id}
          className={cx(styles.toast, leaving === toast.id && styles.out)}
          onMouseEnter={stop}
          onMouseLeave={start}
          onFocus={stop}
          onBlur={start}
        >
          <p className={styles.text}>{toast.message}</p>
          {toast.action ? (
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                toast.action?.onAction();
                dismissToast(toast.id);
              }}
            >
              {toast.action.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
