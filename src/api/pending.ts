// Demo-only "pending" markers (API-CONTRACT §11, CR-5; PROGRESS "BRAC content wiring").
//
// In dev and demo builds (VITE_SHOW_PENDING=1) the mock server sends X-Demo-Pending on each
// response that still holds values BRAC has not supplied: a photo slot with no photo, a
// report PDF not sent yet, a value read from CSV prose that BRAC must confirm. The ApiClient
// notes the header against the parsed body here, and components outline those values:
//
//   <p {...pendingProps(core, 'tagline', 'tagline')}>…</p>
//   html.show-pending .pending { outline: 2px dashed magenta }   (styles/base.css)
//
// The real backend never sends the header. In a production build SHOW_PENDING is the
// constant false, so every function below returns at once and the minifier drops the
// bodies; `pnpm build` fails if the header name or the class names reach dist/ JS
// (tests/build-check/no-demo-markers.mjs).
//
// Pending English (an LText with `en: null`) is not in the header: the UI derives it from the
// value itself. Optional fields that are null render nothing, so they are not marked either.

/** Demo builds only. A compile-time constant: `import.meta.env.VITE_SHOW_PENDING === '1'`. */
export const SHOW_PENDING: boolean = import.meta.env.VITE_SHOW_PENDING === '1';

/** Response header the mock server sets (never the real backend). */
export const PENDING_HEADER = 'X-Demo-Pending';

/** Kinds the header carries (data-pipeline/placeholders HEADER_KINDS). */
export const PENDING_KINDS = ['district-content', 'photo', 'pdf', 'url', 'derived'] as const;
export type PendingKind = (typeof PENDING_KINDS)[number];

export interface PendingItem {
  kind: PendingKind;
  /** RFC 6901 JSON pointer into the response body. */
  pointer: string;
}

const isKind = (k: string): k is PendingKind => (PENDING_KINDS as readonly string[]).includes(k);

/**
 * The header value as items: comma-separated `kind:pointer` (for example
 * `district-content:/tagline, photo:/hero_image`). Unknown kinds and malformed items are
 * skipped, so a newer mock server never breaks an older client.
 */
export function parsePendingHeader(value: string | null | undefined): PendingItem[] {
  if (!value) return [];
  const items: PendingItem[] = [];
  for (const raw of value.split(',')) {
    const item = raw.trim();
    const colon = item.indexOf(':');
    if (colon < 1) continue;
    const kind = item.slice(0, colon);
    const pointer = item.slice(colon + 1);
    if (!isKind(kind) || (pointer !== '' && !pointer.startsWith('/'))) continue;
    items.push({ kind, pointer });
  }
  return items;
}

type Marks = Map<string, PendingKind>;
/** Object (or array) in a response body → its pending keys; '' is the object itself. */
const marks: WeakMap<object, Marks> | null = SHOW_PENDING ? new WeakMap() : null;

const isObject = (v: unknown): v is object => typeof v === 'object' && v !== null;
const unescapeKey = (k: string) => k.replace(/~1/g, '/').replace(/~0/g, '~');

function mark(store: WeakMap<object, Marks>, obj: object, key: string, kind: PendingKind): void {
  let m = store.get(obj);
  if (!m) store.set(obj, (m = new Map<string, PendingKind>()));
  m.set(key, kind);
}

/**
 * Notes a response's X-Demo-Pending items against its parsed body. Each pointer marks the
 * key on its parent object (so a null value can be marked too) and, when the value is an
 * object or array, the value itself. Pointers that do not resolve are ignored.
 */
export function notePending(data: unknown, header: string | null | undefined): void {
  if (!SHOW_PENDING || !marks || !isObject(data)) return;
  for (const { kind, pointer } of parsePendingHeader(header)) {
    const keys = pointer === '' ? [] : pointer.slice(1).split('/').map(unescapeKey);
    const last = keys.pop();
    if (last === undefined) {
      mark(marks, data, '', kind);
      continue;
    }
    let parent: unknown = data;
    for (const k of keys) {
      parent = isObject(parent) ? (parent as Record<string, unknown>)[k] : undefined;
    }
    if (!isObject(parent) || !Object.prototype.hasOwnProperty.call(parent, last)) continue;
    mark(marks, parent, last, kind);
    const value = (parent as Record<string, unknown>)[last];
    if (isObject(value)) mark(marks, value, '', kind);
  }
}

/**
 * The pending kind of `obj[key]`, or of `obj` itself without a key; null when it is not
 * pending (always null outside demo builds). Pass the object exactly as the ApiClient
 * returned it: a copy made by a mapper has no marks.
 */
export function pendingKind(
  obj: object | null | undefined,
  key: string | number = '',
): PendingKind | null {
  if (!SHOW_PENDING || !marks || !obj) return null;
  return marks.get(obj)?.get(String(key)) ?? null;
}

export interface PendingProps {
  className?: string;
  'data-pending'?: PendingKind;
}

/**
 * Props for the element that renders `obj[key]` (or `obj`): `class="pending"` and
 * `data-pending="<kind>"` when the value is pending, merged with `className`; otherwise just
 * `className`. Outside demo builds it never adds anything.
 */
export function pendingProps(
  obj: object | null | undefined,
  key?: string | number,
  className?: string,
): PendingProps {
  const plain: PendingProps = className ? { className } : {};
  if (!SHOW_PENDING) return plain;
  const kind = pendingKind(obj, key);
  if (!kind) return plain;
  return { className: className ? `${className} pending` : 'pending', 'data-pending': kind };
}

/** Turns the outlines on (html.show-pending). Called once by the app entry; no-op in production. */
export function initPendingMarkers(doc: Document = document): void {
  if (!SHOW_PENDING) return;
  doc.documentElement.classList.add('show-pending');
}
