// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bundleSpec, makeValidator } from '../../tests/contract/spec.ts';
import type { ContractImage, MediaFile } from '../images/build.ts';
import { FIXTURES_DIR, OUT, SOURCES } from '../lib/paths.ts';
import { bdPhone, bnFigure, bnList, Source } from './content.ts';
import { csvSections, parseCsv } from './csv.ts';
import type { Fixture } from './build.ts';
import { readMedia } from '../images/build.ts';

describe('CSV parsing', () => {
  it('handles quoted cells with commas, newlines and doubled quotes', () => {
    expect(parseCsv('a,"b, c\nd","e ""f"""\r\ng,h,i')).toEqual([
      ['a', 'b, c\nd', 'e "f"'],
      ['g', 'h', 'i'],
    ]);
  });

  it.each([
    ['৫৫০+', { value: 550, qualifier: 'plus' }],
    ['১২টি', { value: 12, qualifier: 'exact' }],
    ['৩.৫ লাখ', { value: 350000, qualifier: 'approx' }],
    ['প্রায় ৪৫টি', { value: 45, qualifier: 'approx' }],
    ['৮২%', { value: 82, qualifier: 'exact' }],
  ])('figure %s', (s, want) => {
    expect(bnFigure(s)).toEqual(want);
  });

  it('phones become E.164; anything else is an error', () => {
    expect(bdPhone('০২০০০০০০০০৩')).toBe('+8802000000003');
    expect(bdPhone('০১০০০-০০০০০১')).toBe('+8801000000001');
    expect(() => bdPhone('৯৯৯')).toThrow();
  });

  it('splits Bangla lists at commas and ও', () => {
    expect(bnList('পদ্মা, গড়াই ও কুমার')).toEqual(['পদ্মা', 'গড়াই', 'কুমার']);
  });

  it('takes text in the CSV’s own encoding, matching across NFC forms', () => {
    // ড় precomposed (U+09DC) in the CSV, base + nukta in the query.
    const raw = 'রাজবাড়ী জেলা\nপদ্মা';
    const src = new Source(
      csvSections(
        Array.from({ length: 15 }, (_, i) => `${i + 1}. s,ask,"${i === 0 ? raw : 'x'}"`).join('\n'),
      ),
    );
    expect(src.take(1, 'রাজবাড়ী')).toBe('রাজবাড়ী');
    expect(() => src.take(1, 'ঢাকা')).toThrow(/does not contain/);
  });
});

const csvText = existsSync(SOURCES.csv) ? readFileSync(SOURCES.csv, 'utf8') : '';
const manifestFile = path.join(FIXTURES_DIR, 'manifest.json');

describe.skipIf(!existsSync(manifestFile))('committed fixtures', () => {
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as {
    fixtures: Omit<Fixture, 'data'>[];
    placeholders: { file: string; pointer: string }[];
    derived: { section: number; field: string; how: string }[];
  };
  const read = (file: string) =>
    JSON.parse(readFileSync(path.join(FIXTURES_DIR, file), 'utf8')) as unknown;
  const validate = makeValidator(bundleSpec());

  it('every file in the folder is in the manifest, and the reverse', () => {
    const files = (dir: string): string[] =>
      readdirSync(path.join(FIXTURES_DIR, dir), { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)],
      );
    const onDisk = files('')
      .map((f) => f.split(path.sep).join('/'))
      // atlas/ is written by data-pipeline/atlas and read by mocks/handlers/atlas.ts directly.
      .filter((f) => f !== 'README.md' && f !== 'manifest.json' && !f.startsWith('atlas/'))
      .sort();
    expect(onDisk).toEqual(manifest.fixtures.map((f) => f.file).sort());
  });

  it.each(manifest.fixtures.map((f) => [f.file, f.schema]))('%s matches %s', (file, schema) => {
    expect(validate({ $ref: `#/components/schemas/${schema}` }, read(file))).toBeNull();
  });

  it('Rajbari counts match the pipeline (5 upazilas, 35 offices, 3 reports, 1 award)', () => {
    const core = read('districts/82.json') as { stats: Record<string, number> };
    expect(core.stats).toEqual({ upazila_count: 5, branch_count: 35, area_km2: 1129 });
    expect((read('districts/82/offices.json') as { total: number }).total).toBe(35);
    expect((read('districts/26/offices.json') as { total: number }).total).toBe(197);
    expect((read('documents/district-82.json') as { total: number }).total).toBe(3);
    expect((read('awards/district-82.json') as { total: number }).total).toBe(1);
    const areas = read('admin-areas.json') as { districts: unknown[]; upazilas: unknown[] };
    expect([areas.districts.length, areas.upazilas.length]).toEqual([64, 595]);
  });

  it('every one of the 64 districts has a core; the 63 without content are "content coming" (CR-5)', () => {
    const areas = read('admin-areas.json') as { districts: { id: string }[] };
    type Core = {
      tagline: unknown;
      chapters: { has_content: boolean; updated_at: string }[];
      updated_at: string;
    };
    for (const { id } of areas.districts) {
      const core = read(`districts/${id}.json`) as Core;
      if (id === '82') {
        expect(core.tagline).not.toBeNull();
        expect(core.chapters.every((c) => c.has_content)).toBe(true);
        continue;
      }
      expect(core.tagline, id).toBeNull();
      expect(core.chapters.map((c) => c.has_content)).toEqual([false, false, false, false]);
      expect(core.updated_at).toBe('2026-09-23T19:38:00+06:00');
      expect(existsSync(path.join(FIXTURES_DIR, 'districts', id, 'chapters'))).toBe(false);
    }
  });

  it('the manifest carries how each derived value was read', () => {
    expect(manifest.derived.length).toBeGreaterThan(20);
    for (const d of manifest.derived) expect(d.how.length).toBeGreaterThan(5);
  });

  it('names with a null bn still have English (CR-1)', () => {
    const areas = read('admin-areas.json') as {
      upazilas: { name: { bn: unknown; en: unknown } }[];
    };
    const offices = (read('districts/26/offices.json') as { items: { name: { en: unknown } }[] })
      .items;
    for (const u of areas.upazilas) expect(u.name.bn ?? u.name.en).toBeTruthy();
    for (const o of offices) expect(o.name.en).toBeTruthy();
  });

  it.skipIf(!csvText)(
    'Bangla text in the Rajbari chapters is BRAC’s, code point for code point',
    () => {
      const files = ['district', 'brac', 'context', 'visit'].map(
        (c) => `districts/82/chapters/${c}.json`,
      );
      // Derived strings (recorded in reports/fixtures.md) are the only ones not in the CSV.
      const derived = new Set([
        'সুন্দরবন এক্সপ্রেস',
        'বেনাপোল এক্সপ্রেস',
        'বিষাদসিন্ধু রচয়িতার সমাধি এবং সমৃদ্ধ লাইব্রেরি ও জাদুঘর।',
        'রাজবাড়ী',
      ]);
      const strings: string[] = [];
      const walk = (v: unknown, key = ''): void => {
        if (Array.isArray(v)) v.forEach((x) => walk(x, key));
        else if (v && typeof v === 'object') {
          for (const [k, x] of Object.entries(v)) walk(x, k);
        } else if (key === 'bn' && typeof v === 'string') strings.push(v);
      };
      for (const f of files) walk(read(f));
      expect(strings.length).toBeGreaterThan(60);
      const missing = strings.filter(
        (s) => !csvText.includes(s) && !derived.has(s.normalize('NFC')),
      );
      expect(missing).toEqual([]);
    },
  );

  it('English is null in the CSV content (BRAC has supplied no translations)', () => {
    const ens: unknown[] = [];
    const walk = (v: unknown, key = ''): void => {
      if (Array.isArray(v)) v.forEach((x) => walk(x, key));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
      else if (key === 'en') ens.push(v);
    };
    for (const c of ['district', 'brac', 'context', 'visit']) {
      walk(read(`districts/82/chapters/${c}.json`));
    }
    expect(ens.every((e) => e === null)).toBe(true);
  });

  it('placeholders point at real fields', () => {
    for (const p of manifest.placeholders) {
      let node: unknown = read(p.file);
      for (const key of p.pointer.split('/').slice(1)) {
        node = (node as Record<string, unknown>)[key];
      }
      expect(node, `${p.file} ${p.pointer}`).toBeDefined();
    }
  });
});

// The fixtures must be what the builder makes from today's sources (no hand edits).
describe.skipIf(!existsSync(OUT.offices) || !csvText)('fixtures are up to date', () => {
  it('a fresh build equals the committed files', async () => {
    const { buildFixtures } = await import('./build.ts');
    const j = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as unknown;
    const set = buildFixtures(
      j(OUT.adminMaster) as never,
      j(OUT.offices) as never,
      csvText,
      j(OUT.nameFit) as never,
      {
        national: j(path.join(OUT.geoDir, 'national.json')),
        district: (d) => j(path.join(OUT.geoDir, 'districts', `${d}.json`)),
        upazilas: (d) => j(path.join(OUT.geoDir, 'upazila', `${d}.json`)),
      },
      j(OUT.searchIndex),
      readMedia(),
    );
    for (const f of set.fixtures) {
      expect(j(path.join(FIXTURES_DIR, f.file)), f.file).toEqual(f.data);
    }
  });

  it('a slot with media gets it and drops its placeholder', async () => {
    const { buildFixtures } = await import('./build.ts');
    const j = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as unknown;
    const img = (id: string): ContractImage => ({
      id: `img_${id}`,
      width: 4000,
      height: 3000,
      alt: { bn: 'ছবি', en: null },
      credit: 'BRAC',
      focal: { x: 0.5, y: 0.5 },
      dominant_color: '#336699',
      consent_on_file: true,
      variants: [{ w: 360, format: 'jpeg', url: `/mock-media/img/${id}-360.jpg` }],
    });
    const media: MediaFile = {
      v: 1,
      images: {
        hero_82: img('hero_82'),
        hero_01: img('hero_01'),
        prg_82_2: img('prg_82_2'),
        awd_82_2026_1: img('awd_82_2026_1'),
        plc_82_9: img('plc_82_9'),
      },
      docs: {
        doc_82_2024_district: {
          url: '/mock-media/docs/doc_82_2024_district.pdf',
          bytes: 123456,
          pages: 40,
          access: 'restricted',
          language: 'bn',
        },
      },
      warnings: [],
    };
    const set = buildFixtures(
      j(OUT.adminMaster) as never,
      j(OUT.offices) as never,
      csvText,
      j(OUT.nameFit) as never,
      {
        national: j(path.join(OUT.geoDir, 'national.json')),
        district: (d) => j(path.join(OUT.geoDir, 'districts', `${d}.json`)),
        upazilas: (d) => j(path.join(OUT.geoDir, 'upazila', `${d}.json`)),
      },
      j(OUT.searchIndex),
      media,
    );
    const data = (file: string) => set.fixtures.find((f) => f.file === file)?.data as never;
    type Brac = {
      programmes: { image: unknown }[];
      documents: { latest: { file: { url: unknown; bytes: number }; access: string }[] };
      awards: { latest: { photo: unknown }[] };
    };
    expect((data('districts/82.json') as { hero_image: unknown }).hero_image).toEqual(
      img('hero_82'),
    );
    expect((data('districts/01.json') as { hero_image: unknown }).hero_image).toEqual(
      img('hero_01'),
    );
    const brac = data('districts/82/chapters/brac.json') as Brac;
    expect(brac.programmes.map((p) => p.image)).toEqual([null, img('prg_82_2')]);
    expect(brac.awards.latest[0]?.photo).toEqual(img('awd_82_2026_1'));
    expect((data('awards/awd_82_2026_1.json') as { photo: unknown }).photo).toEqual(
      img('awd_82_2026_1'),
    );
    expect(brac.documents.latest[0]).toMatchObject({
      file: { url: null, bytes: 123456 },
      access: 'restricted',
    });
    expect(set.placeholders.map((p) => p.pointer)).not.toContain('/documents/latest/0/file');
    expect(set.placeholders.map((p) => p.pointer)).toContain('/documents/latest/1/file');
    expect(set.unusedMedia).toEqual(['plc_82_9']);
    const { validateFixtures } = await import('./build.ts');
    expect(validateFixtures(set.fixtures)).toEqual([]);
  });
});

// Every pipeline output the API serves (CR-2) matches the contract, not only the fixture copies.
describe.skipIf(!existsSync(path.join(OUT.geoDir, 'districts')))(
  'pipeline outputs vs contract',
  () => {
    const validate = makeValidator(bundleSpec());
    const j = (...p: string[]) => JSON.parse(readFileSync(path.join(...p), 'utf8')) as unknown;
    it('national, all 64 district and upazila files, and the search index', () => {
      expect(
        validate({ $ref: '#/components/schemas/GeoNational' }, j(OUT.geoDir, 'national.json')),
      ).toBeNull();
      expect(validate({ $ref: '#/components/schemas/SearchIndex' }, j(OUT.searchIndex))).toBeNull();
      const ids = readdirSync(path.join(OUT.geoDir, 'districts')).map((f) =>
        f.replace('.json', ''),
      );
      expect(ids).toHaveLength(64);
      for (const id of ids) {
        expect(
          validate(
            { $ref: '#/components/schemas/GeoDistrict' },
            j(OUT.geoDir, 'districts', `${id}.json`),
          ),
          id,
        ).toBeNull();
        expect(
          validate(
            { $ref: '#/components/schemas/GeoUpazilaDetail' },
            j(OUT.geoDir, 'upazila', `${id}.json`),
          ),
          id,
        ).toBeNull();
      }
    });
  },
);
