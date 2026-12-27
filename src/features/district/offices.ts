// The office list: filtered, grouped by upazila, a page at a time.
import type { Schema } from '../../api/index.ts';
import { normalizeInput } from '../../lib/format/index.ts';

export type Office = Schema<'ServicePoint'>;
export interface OfficeGroup {
  /** Bangla name of the upazila or city area; empty for offices whose area we can't name. */
  area: string;
  /** All offices of the group, also those not shown yet. */
  total: number;
  rows: Office[];
}

const plain = (s: string) =>
  normalizeInput(s)
    .toLowerCase()
    .replace(/[\s.,'’()-]/g, '');

export function filterOffices(list: readonly Office[], type: string, text: string): Office[] {
  const q = plain(text);
  return list.filter(
    (o) =>
      (type === 'all' || o.type === type) &&
      (!q ||
        plain(o.name).includes(q) ||
        plain(o.area ?? '').includes(q) ||
        (!!o.code && plain(o.code) === q)),
  );
}

/** Where the offices of a district are: the five areas with most of them, and the rest together. */
export function busiest(
  list: readonly Office[],
  district: string,
): { top: { area: string; n: number }[]; rest: number } {
  const by = new Map<string, number>();
  list.forEach((o) => {
    // An area that only repeats the district's name doesn't say where.
    if (o.area && o.area !== district) by.set(o.area, (by.get(o.area) ?? 0) + 1);
  });
  const top = Array.from(by, ([area, n]) => ({ area, n }))
    .sort((a, b) => b.n - a.n || a.area.localeCompare(b.area, 'bn'))
    .slice(0, 5);
  return { top, rest: list.length - top.reduce((sum, x) => sum + x.n, 0) };
}

/** Sadar first, then by name, unnamed areas last; `picked` moves its group and itself to the top. */
export function groupOffices(
  list: readonly Office[],
  limit: number,
  picked?: string,
): OfficeGroup[] {
  const by = new Map<string, Office[]>();
  list.forEach((o) => {
    const area = o.area ?? '';
    const g = by.get(area);
    if (g) g.push(o);
    else by.set(area, [o]);
  });
  const has = (rows: Office[]) => Number(!!picked && rows.some((o) => o.id === picked));
  const first = (name: string) => (name.endsWith('সদর') ? 1 : name ? 0 : -1);
  const groups = Array.from(by, ([area, rows]) => ({
    area,
    rows: rows
      .slice()
      .sort(
        (a, b) => Number(b.id === picked) - Number(a.id === picked) || a.name.localeCompare(b.name),
      ),
  })).sort(
    (a, b) =>
      has(b.rows) - has(a.rows) ||
      first(b.area) - first(a.area) ||
      a.area.localeCompare(b.area, 'bn'),
  );
  let left = limit;
  return groups.flatMap(({ area, rows }) => {
    const shown = rows.slice(0, Math.max(0, left));
    left -= shown.length;
    return shown.length ? [{ area, total: rows.length, rows: shown }] : [];
  });
}
