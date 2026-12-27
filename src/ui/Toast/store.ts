/** One toast at a time (DESIGN-SPEC §4.29): a new one replaces the current one. */
export interface ToastAction {
  /** Usually "ফিরিয়ে নিন" (undo). */
  label: string;
  onAction: () => void;
}

export interface ToastInput {
  message: string;
  action?: ToastAction | undefined;
}

export interface Toast extends ToastInput {
  id: number;
}

let current: Toast | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

/** Show a toast (4s, or 8s with an action). Replaces any toast on screen. */
export function showToast(input: string | ToastInput): void {
  const t = typeof input === 'string' ? { message: input } : input;
  current = { ...t, id: nextId++ };
  emit();
}

/** Remove the toast (only `id`'s, when given: a stale timer cannot remove a newer toast). */
export function dismissToast(id?: number): void {
  if (!current || (id !== undefined && current.id !== id)) return;
  current = null;
  emit();
}

export function getToast(): Toast | null {
  return current;
}

export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
