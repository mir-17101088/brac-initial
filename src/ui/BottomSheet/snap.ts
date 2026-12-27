export type Snap = 'peek' | 'half' | 'full';

/** Visible height of each snap (DESIGN-SPEC §4.24): peek 168, half 50vh, full = the panel. */
export function snapHeight(snap: Snap, panel: number, viewport: number): number {
  if (snap === 'peek') return Math.min(168, panel);
  if (snap === 'half') return Math.min(viewport * 0.5, panel);
  return panel;
}

/** A release faster than this (px/ms) jumps one snap in the fling direction (§9.5). */
export const FLING = 0.5;

/**
 * Where a drag ends: one snap on in the fling direction above 0.5px/ms, else the snap
 * nearest the visible height. `null` = flung down past the lowest snap (close).
 */
export function releaseSnap(
  snaps: readonly Snap[],
  from: Snap,
  visible: number,
  velocity: number,
  panel: number,
  viewport: number,
): Snap | null {
  const i = snaps.indexOf(from);
  if (Math.abs(velocity) > FLING) {
    // velocity > 0: the finger moves down and the sheet shrinks.
    const to = velocity > 0 ? i - 1 : i + 1;
    if (to < 0) return null;
    return snaps[Math.min(to, snaps.length - 1)] ?? from;
  }
  let best = from;
  let dist = Infinity;
  for (const s of snaps) {
    const d = Math.abs(snapHeight(s, panel, viewport) - visible);
    if (d < dist) {
      dist = d;
      best = s;
    }
  }
  return best;
}
