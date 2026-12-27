// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OUT } from '../lib/paths.ts';
import type { SearchIndex } from './build.ts';
import { searchKey } from './normalise.ts';

// The spec for the client's query normaliser (B5 ports these vectors with the function).
describe('searchKey (search-key-v1)', () => {
  it.each([
    ['Rajbari Sadar', 'rajbarisadar'],
    ["Cox's Bazar", 'coxsbazar'],
    ['Daridaha/Shibgonj', 'daridahashibgonj'],
    ['৪৬৩', '463'],
    ['রাজবাড়ী', searchKey('রাজবারি')],
    ['গোয়ালন্দ', searchKey('গোযালন্দ')],
    ['চাঁদপুর', searchKey('চাদপুর')],
    ['রাঙ্গামাটি', searchKey('রাংগামাটি')],
    ['বাঁশ খালি', searchKey('বাশখালী')],
  ])('%s → %s', (input, expected) => {
    expect(searchKey(input)).toBe(expected);
  });

  it('keeps distinct Bangla names apart', () => {
    expect(searchKey('নলছিটি')).not.toBe(searchKey('নলসিটি'));
  });
});

describe.skipIf(!existsSync(OUT.searchIndex))('generated search index', () => {
  const index = JSON.parse(readFileSync(OUT.searchIndex, 'utf8')) as SearchIndex;

  it('holds 64 districts, 595 upazilas and 3,316 offices', () => {
    expect(index.districts).toHaveLength(64);
    expect(index.upazilas).toHaveLength(595);
    expect(index.offices).toHaveLength(3316);
  });

  it('finds old spellings through district keys', () => {
    const find = (q: string) =>
      index.districts.filter((d) => d[5].some((k) => k.includes(searchKey(q)))).map((d) => d[1]);
    for (const [q, slug] of [
      ['Comilla', 'cumilla'],
      ['Jessore', 'jashore'],
      ['Bogra', 'bogura'],
      ['Chittagong', 'chattogram'],
      ['Maulvibazar', 'moulvibazar'],
      ['Brahamanbaria', 'brahmanbaria'],
      ['রাজবাড়ী', 'rajbari'],
    ] as const) {
      expect(find(q)).toContain(slug);
    }
  });

  it('finds a branch by Bangla digits', () => {
    const q = searchKey('৪৬৩');
    expect(index.offices.filter((o) => o[1] === q).map((o) => o[3])).toEqual(['Rajbari sadar']);
  });
});
