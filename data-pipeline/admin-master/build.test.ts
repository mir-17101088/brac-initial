// @vitest-environment node
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { joinOffices, loadPlacemarks } from '../kml-import/offices.ts';
import { SOURCES } from '../lib/paths.ts';
import { loadUpazilas } from '../lib/upazilas.ts';
import { buildAdminMaster, upazilaSlugs } from './build.ts';

describe('upazilaSlugs', () => {
  it('suffixes names shared across districts with the district, and within one with the GeoCode tail', () => {
    const slugs = upazilaSlugs([
      { id: '30330034', nameEn: 'Kaliganj', districtEn: 'Gazipur' },
      { id: '40440033', nameEn: 'Kaliganj', districtEn: 'Jhenaidah' },
      { id: '30262016', nameEn: 'Dhanmondi', districtEn: 'Dhaka' },
      { id: '30262516', nameEn: 'Dhanmondi', districtEn: 'Dhaka' },
      { id: '30820007', nameEn: 'Baliakandi', districtEn: 'Rajbari' },
      { id: '20220016', nameEn: "Cox's Bazar Sadar", districtEn: "Cox's Bazar" },
    ]);
    expect(Object.fromEntries(slugs)).toEqual({
      '30330034': 'kaliganj-gazipur',
      '40440033': 'kaliganj-jhenaidah',
      '30262016': 'dhanmondi-2016',
      '30262516': 'dhanmondi-2516',
      '30820007': 'baliakandi',
      '20220016': 'coxs-bazar-sadar',
    });
  });
});

// Runs on Mir's real files when they are in data-pipeline/sources (they are git-ignored).
const haveSources = existsSync(SOURCES.kml) && existsSync(SOURCES.upazilas);

describe.skipIf(!haveSources)('admin master from the real sources', () => {
  // skipIf still runs this body while collecting tests; don't read missing files.
  if (!haveSources) return;
  const units = loadUpazilas();
  const master = buildAdminMaster({ offices: joinOffices(loadPlacemarks(), units), units });

  it('has 8 divisions, 64 districts and 595 upazilas with unique slugs', () => {
    expect(master.divisions).toHaveLength(8);
    expect(master.districts).toHaveLength(64);
    expect(master.upazilas).toHaveLength(595);
    const slugs = master.upazilas.map((u) => u.slug);
    expect(new Set(slugs).size).toBe(595);
    expect(new Set(master.districts.map((d) => d.slug)).size).toBe(64);
  });

  it('suffixes exactly the 13 cross-district and 13 within-district repeated names', () => {
    const cross = master.upazilas.filter(
      (u) =>
        /-[a-z]+$/.test(u.slug) &&
        master.upazilas.some(
          (o) => o.id !== u.id && o.name.en === u.name.en && o.district_id !== u.district_id,
        ),
    );
    expect(new Set(cross.map((u) => u.name.en)).size).toBe(13);
    const within = master.upazilas.filter((u) => /-[0-9]{4}$/.test(u.slug));
    expect(new Set(within.map((u) => u.name.en)).size).toBe(13);
  });

  it('mines Rajbari names and counts by polygon (12/8/6/5/4)', () => {
    const raj = master.districts.find((d) => d.id === '82');
    expect(raj).toMatchObject({
      slug: 'rajbari',
      name: { bn: 'রাজবাড়ী', en: 'Rajbari' },
      office_count: 35,
      upazila_count: 5,
    });
    const ups = master.upazilas.filter((u) => u.district_id === '82');
    expect(Object.fromEntries(ups.map((u) => [u.name.bn, u.office_count]))).toEqual({
      বালিয়াকান্দি: 6,
      গোয়ালন্দ: 4,
      কালুখালী: 5,
      পাংশা: 8,
      'রাজবাড়ী সদর': 12,
    });
  });

  it('names every district in Bangla, and divisions after their head district', () => {
    expect(master.districts.every((d) => d.name.bn)).toBe(true);
    expect(master.divisions.map((d) => d.name.bn)).toEqual([
      'বরিশাল',
      'চট্টগ্রাম',
      'ঢাকা',
      'খুলনা',
      'ময়মনসিংহ',
      'রাজশাহী',
      'রংপুর',
      'সিলেট',
    ]);
  });

  it('keeps the KML spellings as aliases', () => {
    const alias = (slug: string) => master.districts.find((d) => d.slug === slug)?.aliases;
    expect(alias('cumilla')).toEqual(['comilla']);
    expect(alias('jashore')).toEqual(['jessore']);
    expect(alias('chattogram')).toEqual(['chittagong']);
  });

  it('never invents a name: every unnamed unit carries a reason', () => {
    const unnamed = master.upazilas.filter((u) => u.name.bn === null);
    expect(unnamed.every((u) => u.bn_source.status === 'needs_brac' && u.bn_source.reason)).toBe(
      true,
    );
    expect(master.upazilas.length - unnamed.length).toBeGreaterThan(500);
  });
});
