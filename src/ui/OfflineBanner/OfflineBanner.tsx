import { useEffect, useState } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import { t } from '../strings/shell.ts';
import styles from './OfflineBanner.module.css';

/** The leave fade (§4.32: opacity 160ms). */
export const OFFLINE_OUT_MS = 160;

export interface OfflineBannerProps {
  /** Driven by the connection state (F9: `navigator.onLine` + online/offline events). */
  offline: boolean;
  className?: string | undefined;
}

/**
 * OfflineBanner (DESIGN-SPEC §4.32): directly under the header and sticky with it; ink with
 * on-ink text, the offline glyph and "আপনি অফলাইনে আছেন · সংরক্ষিত তথ্য দেখাচ্ছে". The
 * `role="status"` slot is always mounted so the text is announced when it appears. Back
 * online, the banner fades out (160ms) and the shell shows the toast "আবার অনলাইনে".
 */
export function OfflineBanner({ offline, className }: OfflineBannerProps) {
  useLang();
  // Keep the banner for the fade after `offline` turns false (state from the previous render).
  const [prev, setPrev] = useState(offline);
  const [leaving, setLeaving] = useState(false);
  if (prev !== offline) {
    setPrev(offline);
    setLeaving(!offline);
  }
  useEffect(() => {
    if (!leaving) return undefined;
    const id = window.setTimeout(() => setLeaving(false), OFFLINE_OUT_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);

  const show = offline || leaving;
  return (
    <div role="status" className={cx(styles.slot, className)}>
      {show ? (
        <div className={cx(styles.banner, !offline && styles.out)}>
          <Glyph name="offline" size={20} />
          <p className={styles.text}>{t('offline.text')}</p>
        </div>
      ) : null}
    </div>
  );
}
