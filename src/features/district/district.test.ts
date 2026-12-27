import { describe, expect, test } from 'vitest';
import type { AtlasDistrict } from '../../api/index.ts';
import { lineFor } from './facts.ts';
import { busiest, filterOffices, groupOffices, type Office } from './offices.ts';

const d = (id: string, more: Partial<AtlasDistrict> = {}) =>
  ({
    id,
    division_id: '30',
    name: id,
    neighbours: ['x', 'y'],
    label: [0, 0],
    point_total: 10,
    upazila_count: 5,
    ...more,
  }) as unknown as AtlasDistrict;
const o = (
  id: string,
  name: string,
  area: string | null,
  type = 'mf',
  code: string | null = null,
) => ({ id, name, area, type, code }) as Office;

describe('lineFor', () => {
  test('city districts leave the upazila count out', () => {
    expect(lineFor(d('a', { upazila_count: null }), 'ঢাকা')).toBe('১০টি কেন্দ্র, ঢাকা বিভাগ');
  });
});

describe('offices', () => {
  const list = [
    o('1', 'Pangsha', 'পাংশা', 'mf', '463'),
    o('2', 'Alipur', 'রাজবাড়ী সদর'),
    o('3', 'Belgachi', 'রাজবাড়ী সদর', 'bank'),
    o('4', 'Somewhere', null),
  ];

  test('name, code in either digits, and type', () => {
    expect(filterOffices(list, 'all', 'pang').map((x) => x.id)).toEqual(['1']);
    expect(filterOffices(list, 'all', '৪৬৩').map((x) => x.id)).toEqual(['1']);
    expect(filterOffices(list, 'all', 'পাংশা').map((x) => x.id)).toEqual(['1']);
    expect(filterOffices(list, 'bank', '').map((x) => x.id)).toEqual(['3']);
  });

  test('Sadar first, unnamed areas last, cut at the limit, the picked office on top', () => {
    expect(groupOffices(list, 2).map((g) => [g.area, g.total, g.rows.length])).toEqual([
      ['রাজবাড়ী সদর', 2, 2],
    ]);
    expect(groupOffices(list, 20).map((g) => g.area)).toEqual(['রাজবাড়ী সদর', 'পাংশা', '']);
    const picked = groupOffices(list, 20, '1');
    expect(picked[0]!.rows[0]!.id).toBe('1');
  });

  test('where most offices are; an area that only repeats the district is left to the rest', () => {
    expect(busiest([...list, o('5', 'City', 'রাজবাড়ী')], 'রাজবাড়ী')).toEqual({
      top: [
        { area: 'রাজবাড়ী সদর', n: 2 },
        { area: 'পাংশা', n: 1 },
      ],
      rest: 2,
    });
  });
});
