// @vitest-environment node
// (wawoff2, which decodes the shipped woff2, rejects jsdom-realm typed arrays.)
import { describe, expect, test } from 'vitest';
import type { AdminMaster } from '../admin-master/build.ts';
import { openFont } from '../lib/font.ts';
import { readJson } from '../lib/io.ts';
import { OUT } from '../lib/paths.ts';
import {
  buildNameFit,
  contractNameFit,
  DEFAULT_FONTS,
  DISPLAY_XL,
  fitName,
  loadFont,
  RANGES,
  SOURCE_FONT,
} from './build.ts';

// The variable source is the design lead's Chrome reference; the fit itself is measured on
// the shipped display subsets (Decision 6: wght pinned at 700, wdth 75–100), as `main` does.
const source = openFont(SOURCE_FONT);
const font = await loadFont(DEFAULT_FONTS.bn);
const fontEn = await loadFont(DEFAULT_FONTS.en);
const master = readJson<AdminMaster>(OUT.adminMaster);
const file = buildNameFit(master, font, fontEn);
const fontFor = (lang: 'bn' | 'en') => (lang === 'bn' ? font : fontEn);
const CHAPAI = 'চাঁপাইনবাবগঞ্জ';

describe('HarfBuzz measurement', () => {
  test('reproduces the design lead’s Chrome numbers (DESIGN-SPEC §10.4)', () => {
    expect(source.measure(CHAPAI, 72, { wght: 700, wdth: 75 })).toBeCloseTo(331.4, 1);
    expect(source.measure(CHAPAI, 72, { wght: 700, wdth: 100 })).toBeCloseTo(446.4, 1);
  });

  test('the shipped display subsets are 700 instances with wdth 75–100', () => {
    for (const f of [font, fontEn]) {
      expect(Object.keys(f.axes)).toEqual(['wdth']);
      expect(f.axes.wdth).toMatchObject({ min: 75, max: 100 });
    }
  });

  test('the shipped subset measures within 0.5px of the source at wght 700', () => {
    for (const [f, name] of [
      [font, CHAPAI],
      [font, 'ব্রাহ্মণবাড়িয়া'],
      [fontEn, 'Brahmanbaria'],
      [fontEn, "Cox's Bazar"],
    ] as const) {
      for (const wdth of [75, 88, 100]) {
        const shipped = f.measure(name, 68, { wght: 700, wdth });
        const src = source.measure(name, 68, { wght: 700, wdth });
        expect(Math.abs(shipped - src), `${name} ${wdth}`).toBeLessThan(0.5);
      }
    }
  });

  test('width is linear in wdth (within 0.5px at 68px)', () => {
    for (const [f, name] of [
      [font, CHAPAI],
      [font, 'ব্রাহ্মণবাড়িয়া'],
      [fontEn, 'Brahmanbaria'],
    ] as const) {
      const w = (wdth: number) => f.measure(name, 68, { wght: 700, wdth });
      for (const mid of [80, 85, 90, 95]) {
        const linear = w(75) + ((w(100) - w(75)) * (mid - 75)) / 25;
        expect(Math.abs(w(mid) - linear)).toBeLessThan(0.5);
      }
    }
  });

  // The shipped display face renders 660 as 700 (one instance); this guards a future
  // variable display face: the dark theme's lighter weight must never be wider.
  test('the dark theme’s lighter weight (660) is never wider than 700 (source)', () => {
    for (const d of file.districts) {
      for (const r of RANGES) {
        const at = (wght: number) =>
          source.measure(d.name.bn, DISPLAY_XL.size[r], { wght, wdth: d.bn.wdth[r] });
        expect(at(660)).toBeLessThanOrEqual(at(700));
      }
    }
  });
});

describe('fit for all 64 districts', () => {
  test('covers every district once, in id order', () => {
    const ids = file.districts.map((d) => d.id);
    expect(ids).toHaveLength(64);
    expect(ids).toEqual([...ids].sort());
  });

  test.each(['bn', 'en'] as const)('%s: every name fits its measure at wdth 75–100', (lang) => {
    for (const d of file.districts) {
      for (const r of RANGES) {
        const f = d[lang];
        expect(f.wdth[r]).toBeGreaterThanOrEqual(75);
        expect(f.wdth[r]).toBeLessThanOrEqual(100);
        expect(Number.isInteger(f.wdth[r])).toBe(true);
        const size = f.size[r] ?? DISPLAY_XL.size[r];
        const w = fontFor(lang).measure(d.name[lang], size, { wght: 700, wdth: f.wdth[r] });
        expect(w).toBeLessThanOrEqual(DISPLAY_XL.measure[r]);
      }
    }
  });

  test.each(['bn', 'en'] as const)(
    '%s: the fit is tight (one more wdth unit overflows)',
    (lang) => {
      for (const d of file.districts) {
        for (const r of RANGES) {
          const f = d[lang];
          if (f.wdth[r] === 100 || f.size[r] !== null) continue;
          const w = fontFor(lang).measure(d.name[lang], DISPLAY_XL.size[r], {
            wght: 700,
            wdth: f.wdth[r] + 1,
          });
          expect(w).toBeGreaterThan(DISPLAY_XL.measure[r]);
        }
      }
    },
  );

  test('Bangla never needs a size step; in English only Chapainababganj does', () => {
    for (const d of file.districts) {
      expect(RANGES.every((r) => d.bn.size[r] === null)).toBe(true);
      const steps = RANGES.filter((r) => d.en.size[r] !== null);
      if (d.name.en === 'Chapainababganj') expect(steps).toEqual([...RANGES]);
      else expect(steps).toEqual([]);
    }
    const chapai = file.districts.find((d) => d.name.en === 'Chapainababganj');
    expect(chapai?.en.size.mobile).toBe(57); // DESIGN-SPEC §10.4: "57px at 390"
  });

  test('agrees with DESIGN-SPEC §10.4 on the condensed Bangla names (±1 wdth)', () => {
    const spec: Record<string, [number, number, number, number]> = {
      ব্রাহ্মণবাড়িয়া: [85, 84, 98, 85],
      নারায়ণগঞ্জ: [99, 98, 100, 99],
      কিশোরগঞ্জ: [99, 98, 100, 99],
      [CHAPAI]: [76, 76, 88, 76],
      লালমনিরহাট: [85, 85, 99, 85],
      নীলফামারী: [99, 98, 100, 99],
      মৌলভীবাজার: [79, 79, 93, 80],
    };
    for (const [name, want] of Object.entries(spec)) {
      const d = file.districts.find((x) => x.name.bn === name);
      expect(d, name).toBeDefined();
      RANGES.forEach((r, i) => {
        expect(
          Math.abs((d?.bn.wdth[r] ?? 0) - (want[i] as number)),
          `${name} ${r}`,
        ).toBeLessThanOrEqual(1);
      });
    }
  });

  test('a name the font cannot shape is an error, not a silent width', () => {
    expect(() => fitName(font, 'রাজবাড়ী\u{1F600}')).toThrow(/lacks glyphs/);
  });

  test('the committed out/name-fit.json is current (re-run `pnpm data:name-fit`)', () => {
    expect(readJson(OUT.nameFit)).toEqual(file);
  });

  test('contract shape: wdth and size per range for both languages (CR-3)', () => {
    const nf = contractNameFit(file, '82');
    expect(Object.keys(nf.bn)).toEqual(['wdth', 'size']);
    expect(nf.bn.wdth).toEqual({ compact: 100, mobile: 100, tablet: 100, desktop: 100 });
    expect(() => contractNameFit(file, '99')).toThrow();
  });
});
