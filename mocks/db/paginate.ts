// Cursor pagination for the mock API (ARCHITECTURE §3, API-CONTRACT §7):
// `?limit=12&cursor=…` → `{items, next_cursor, total}`, limit 1–50, default 12. The cursor
// carries the key of the last item sent, so it stays stable while new items arrive at the top
// (the review queue needs this). Clients treat it as opaque.

export const DEFAULT_LIMIT = 12;
export const MAX_LIMIT = 50;

export interface PageParams {
  limit: number;
  cursor: string | null;
}

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
  total: number;
}

const toBase64Url = (s: string) =>
  btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (s: string) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
};

/** An opaque cursor for "the items after `key`". Keys are ids (ASCII). */
export function encodeCursor(key: string): string {
  return toBase64Url(`k:${key}`);
}

/** The key inside a cursor, or null when it is not one of ours. */
export function decodeCursor(cursor: string): string | null {
  try {
    const raw = fromBase64Url(cursor);
    return raw.startsWith('k:') && raw.length > 2 ? raw.slice(2) : null;
  } catch {
    return null;
  }
}

/** `limit` from the query: null when absent, NaN when malformed or out of 1–50. */
export function parseLimit(value: string | null): number | null {
  if (value === null) return null;
  if (!/^[0-9]{1,3}$/.test(value)) return NaN;
  const n = Number(value);
  return n >= 1 && n <= MAX_LIMIT ? n : NaN;
}

/**
 * One page of `all` (already filtered and sorted). `start` is the index of the first item in
 * `all`, so callers can map per-item data (such as X-Demo-Pending pointers) onto the page.
 * Returns null when the cursor is malformed or names an item that is not in the list.
 */
export function paginate<T>(
  all: readonly T[],
  params: PageParams,
  keyOf: (item: T) => string,
): { page: Page<T>; start: number } | null {
  let start = 0;
  if (params.cursor !== null) {
    const key = decodeCursor(params.cursor);
    const at = key === null ? -1 : all.findIndex((item) => keyOf(item) === key);
    if (at < 0) return null;
    start = at + 1;
  }
  const items = all.slice(start, start + params.limit);
  const last = items[items.length - 1];
  const more = start + items.length < all.length;
  return {
    page: {
      items,
      next_cursor: more && last !== undefined ? encodeCursor(keyOf(last)) : null,
      total: all.length,
    },
    start,
  };
}
