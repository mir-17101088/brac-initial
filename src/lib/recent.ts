// The last few pages someone opened, for the search screen. Kept on this phone.
export interface Recent {
  /** The link, which also tells entries apart. */
  to: string;
  name: string;
  /** District outline (AtlasDistrict.mark); offices have none. */
  mark?: string;
}
const KEY = 'bd.recent';

export function readRecent(): Recent[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v)
      ? (v as Recent[]).filter((r) => typeof r?.to === 'string' && typeof r.name === 'string')
      : [];
  } catch {
    return [];
  }
}

export function remember(r: Recent): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([r, ...readRecent().filter((x) => x.to !== r.to)].slice(0, 4)),
    );
  } catch {
    // Not kept: the search screen simply has no history.
  }
}
