import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { Dialog } from '../Dialog/index.ts';
import { t } from '../strings/shell.ts';
import { releaseSnap, snapHeight, type Snap } from './snap.ts';
import styles from './BottomSheet.module.css';

export type { Snap } from './snap.ts';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  /** The sheet heading; it names the sheet and takes focus on open. */
  title: ReactNode;
  /** Heading element. Default `h2`. */
  headingLevel?: 2 | 3;
  /**
   * Modal (filters, switcher, confirm): `<dialog>` + showModal. Default false: a labelled
   * `<section>` (region) that leaves the map usable (the branch sheet).
   */
  modal?: boolean;
  /** Snap points, low to high. `null`: a content-height sheet with no handle (confirm). */
  snaps?: readonly Snap[] | null;
  /** Controlled snap. */
  snap?: Snap | undefined;
  /** Initial snap when uncontrolled. Default the lowest. */
  defaultSnap?: Snap | undefined;
  onSnapChange?: ((snap: Snap) => void) | undefined;
  /** Modal only. Default true; false = no Esc, no tap above (session expired). */
  dismissible?: boolean;
  /** Where focus goes on open instead of the heading (ConfirmSheet: the secondary action). */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  /** Extra class on the panel. */
  className?: string | undefined;
  children: ReactNode;
}

const DEFAULT_SNAPS: readonly Snap[] = ['peek', 'half', 'full'];
const DRAG_SLOP = 8;

function exitMs(): number {
  return document.documentElement.classList.contains('lite') ? 0 : 200;
}

interface DragState {
  id: number;
  y0: number;
  base: number;
  h: number;
  lastY: number;
  lastT: number;
  v: number;
  moved: boolean;
}

/**
 * BottomSheet (DESIGN-SPEC §4.24, §9.5): surface-raised, 2px ink top, `--elev-float` (none in
 * dark), radius 0, no scrim. Snaps: peek 168 / half 50vh / full (top at 56). The sheet
 * follows the finger 1:1; a release picks the nearest snap, or the next in the fling
 * direction above 0.5px/ms. Snap 280ms standard, close 200ms exit; transform only (opacity
 * under reduced motion). The handle (44 tall, full width) steps peek → half → full → peek.
 * Focus moves to the heading on open; Esc closes. Modal sheets close on a tap above them.
 * Focus return for the non-modal sheet (the pin's list row or the map) is the caller's.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  headingLevel = 2,
  modal = false,
  snaps = DEFAULT_SNAPS,
  snap: snapProp,
  defaultSnap,
  onSnapChange,
  dismissible = true,
  initialFocus,
  className,
  children,
}: BottomSheetProps) {
  useLang();
  const uid = useId();
  const titleId = `${uid}-title`;
  const bodyId = `${uid}-body`;
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [inner, setInner] = useState<Snap | undefined>(defaultSnap ?? snaps?.[0]);
  const snap = snapProp ?? inner;
  const setSnap = (s: Snap) => {
    setInner(s);
    onSnapChange?.(s);
  };

  // Non-modal presence: stay mounted through the exit motion (derived state in render).
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted || modal) return;
    const timer = window.setTimeout(() => setMounted(false), exitMs());
    return () => window.clearTimeout(timer);
  }, [open, mounted, modal]);

  // Non-modal: focus the heading on open (the modal path goes through Dialog).
  useLayoutEffect(() => {
    if (modal || !open) return;
    (initialFocus?.current ?? heading.current)?.focus();
    // initialFocus is read once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, modal]);

  // Non-modal: Esc inside the sheet closes it (a native listener: the section is a region).
  const region = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  useLayoutEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const el = region.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      closeRef.current();
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  }, [mounted]);

  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    const el = panel.current;
    if (!el || !snaps || !snap || e.button !== 0) return;
    const h = el.offsetHeight;
    drag.current = {
      id: e.pointerId,
      y0: e.clientY,
      base: h - snapHeight(snap, h, window.innerHeight),
      h,
      lastY: e.clientY,
      lastT: e.timeStamp,
      v: 0,
      moved: false,
    };
    suppressClick.current = false;
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    const el = panel.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dy) < DRAG_SLOP) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      el.setAttribute('data-dragging', '');
    }
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.v = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    el.style.transform = `translateY(${Math.max(0, d.base + dy)}px)`;
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    const el = panel.current;
    drag.current = null;
    if (!d || !el || !d.moved || !snaps || !snap) return;
    suppressClick.current = true;
    el.removeAttribute('data-dragging');
    el.style.transform = '';
    const visible = d.h - Math.max(0, d.base + (e.clientY - d.y0));
    const next = releaseSnap(snaps, snap, visible, d.v, d.h, window.innerHeight);
    if (next !== null) setSnap(next);
    else if (!modal || dismissible) onClose();
    else setSnap(snaps[0] ?? snap);
  };

  const onHandle = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (!snaps || !snap) return;
    const i = snaps.indexOf(snap);
    setSnap(snaps[(i + 1) % snaps.length] ?? snap);
  };

  const dragProps = snaps
    ? { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }
    : {};
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  const sheet = (
    <div
      ref={panel}
      className={cx(styles.panel, snaps ? snap && styles[snap] : styles.fit, className)}
    >
      {snaps ? (
        <button
          type="button"
          className={cx(styles.handle, 'inset')}
          aria-expanded={snap !== snaps[0]}
          aria-controls={bodyId}
          aria-label={t('sheet.handle')}
          onClick={onHandle}
          {...dragProps}
        >
          <span className={styles.bar} aria-hidden="true" />
        </button>
      ) : null}
      <div className={cx(styles.head, !snaps && styles.headFit)} {...dragProps}>
        <Heading id={titleId} ref={heading} tabIndex={-1} className={styles.title}>
          {title}
        </Heading>
      </div>
      <div id={bodyId} className={styles.body}>
        {children}
      </div>
    </div>
  );

  if (modal) {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        dismissible={dismissible}
        initialFocus={initialFocus ?? heading}
        aria-labelledby={titleId}
        className={styles.layer}
      >
        <div className={styles.slide}>{sheet}</div>
      </Dialog>
    );
  }
  if (!mounted) return null;
  return (
    <section
      aria-labelledby={titleId}
      className={cx(styles.region, styles.slide)}
      data-state={open ? 'open' : 'exit'}
      ref={region}
    >
      {sheet}
    </section>
  );
}
