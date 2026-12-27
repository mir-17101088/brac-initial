import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { cx } from '../cx.ts';
import styles from './Dialog.module.css';

/** `enter`: shown, before the enter transition; `open`; `exit`: leaving, then `close()`. */
export type DialogState = 'enter' | 'open' | 'exit';

export interface DialogProps {
  open: boolean;
  /** Esc, a tap outside the panel, or the browser closing the dialog (when dismissible). */
  onClose: () => void;
  /** Default true. False: Esc and outside taps do nothing (SessionExpiredSheet). */
  dismissible?: boolean;
  /** A tap outside the children closes (modal sheets). Default = `dismissible`. */
  closeOnOutside?: boolean;
  /** Where focus goes on open. Default: the first focusable control, else the dialog. */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  /** How long the exit transition runs before `close()` (ms). Default 200 (§9.5 close). */
  exitMs?: number;
  'aria-labelledby'?: string | undefined;
  'aria-label'?: string | undefined;
  'aria-describedby'?: string | undefined;
  /** On the `<dialog>`: a full-viewport, transparent layer; children place the panel. */
  className?: string | undefined;
  id?: string | undefined;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function isLite(): boolean {
  return document.documentElement.classList.contains('lite');
}

/**
 * Modal dialog base on native `<dialog>` + `showModal()` (ARCHITECTURE §8): the page goes
 * inert (the `inert` attribute is Chrome 102), Esc arrives as `cancel`, the dialog sits in
 * the top layer. This adds what Chrome 84 lacks or what the sheets need:
 * - focus to `initialFocus` or the first control on open, back to the opener on close;
 * - `data-state` (enter → open → exit) on the `<dialog>` for transform/opacity motion, and
 *   `close()` only after `exitMs`;
 * - a tap outside the children (on the transparent dialog itself) closes when allowed;
 * - non-dismissible dialogs ignore Esc and reopen if the browser force-closes them.
 * History entries for Android Back are F9's (onClose is the hook).
 */
export function Dialog({
  open,
  onClose,
  dismissible = true,
  closeOnOutside = dismissible,
  initialFocus,
  exitMs = 200,
  className,
  children,
  ...aria
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // Latest props for the native listeners (bound once).
  const live = useRef({ open, onClose, dismissible, closeOnOutside });
  useLayoutEffect(() => {
    live.current = { open, onClose, dismissible, closeOnOutside };
  });

  useLayoutEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    // The motion state lives on the element (an external system for React).
    const setState = (s: DialogState) => {
      dlg.dataset.state = s;
    };
    if (open) {
      if (!dlg.open) {
        const active = document.activeElement;
        opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
        setState('enter');
        dlg.showModal();
        // Flush styles at the `enter` state so the transition to `open` runs.
        void dlg.offsetWidth;
        const target = initialFocus?.current ?? dlg.querySelector<HTMLElement>(FOCUSABLE) ?? dlg;
        if (target === dlg && !dlg.hasAttribute('tabindex')) dlg.setAttribute('tabindex', '-1');
        target.focus();
      }
      // Also reverses an exit that was still running.
      setState('open');
      return;
    }
    if (!open && dlg.open) {
      setState('exit');
      const timer = window.setTimeout(
        () => {
          if (dlg.open) dlg.close();
          setState('enter');
          const back = opener.current;
          opener.current = null;
          if (back && back.isConnected) back.focus();
        },
        isLite() ? 0 : exitMs,
      );
      return () => window.clearTimeout(timer);
    }
    return undefined;
    // initialFocus is read once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, exitMs]);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    const onCancel = (e: Event) => {
      // Esc: we close ourselves (with the exit motion), or not at all.
      e.preventDefault();
      if (live.current.dismissible) live.current.onClose();
    };
    const onNativeClose = () => {
      const { open: wanted, dismissible: canDismiss, onClose: close } = live.current;
      if (!wanted) return;
      // The browser closed it (a forced close request): honour or undo it.
      if (canDismiss) close();
      else dlg.showModal();
    };
    // A tap outside the panel lands on the transparent dialog itself (or its ::backdrop).
    // Both ends of the gesture must be outside, so a drag out of the panel is not a tap.
    let downOnSelf = false;
    const onDown = (e: Event) => {
      downOnSelf = e.target === dlg;
    };
    const onTap = (e: Event) => {
      const outside = e.target === dlg && downOnSelf;
      downOnSelf = false;
      const { closeOnOutside: allowed, dismissible: canDismiss, onClose: close } = live.current;
      if (outside && allowed && canDismiss) close();
    };
    dlg.addEventListener('cancel', onCancel);
    dlg.addEventListener('close', onNativeClose);
    dlg.addEventListener('pointerdown', onDown);
    dlg.addEventListener('click', onTap);
    return () => {
      dlg.removeEventListener('cancel', onCancel);
      dlg.removeEventListener('close', onNativeClose);
      dlg.removeEventListener('pointerdown', onDown);
      dlg.removeEventListener('click', onTap);
      if (dlg.open) dlg.close();
    };
  }, []);

  // Unmounted while open: give focus back.
  useEffect(
    () => () => {
      const back = opener.current;
      if (back && back.isConnected) back.focus();
    },
    [],
  );

  return (
    <dialog ref={ref} {...aria} aria-modal="true" className={cx(styles.dialog, className)}>
      {children}
    </dialog>
  );
}
