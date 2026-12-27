// Step 5: name-fit (DESIGN-SPEC §10.4, ARCHITECTURE §7). Every district name sits at one size
// per breakpoint and is fitted to the measure by the wdth axis alone (75–100), like station
// names on one sign system. HarfBuzz shapes each name at wght 700 in the shipped display
// subset (Decision 6): Bangla names in public/fonts/brac-anek-display-bn.woff2, English names
// in brac-anek-display-latin.woff2, the files the browser actually renders them with:
//
//   wdth = 100                                    if W100 <= M
//   wdth = floor(75 + 25 * (M - W75) / (W100 - W75))   otherwise (width is linear in wdth)
//   size = floor(S * M / W75) at wdth 75          if W75 > M (only Chapainababganj in English)
//
// The estimate is then checked by shaping and settled on the widest whole wdth that fits, so
// every output is a measured fit, not an extrapolation. Widths ignore the English display
// tracking (-0.01em), which only narrows a name, so the fit errs on the safe side.
//
//   node data-pipeline/name-fit/build.ts [--font path/to/font.(ttf|woff2)] [--font-en path]
//   (--font alone measures both languages in that one font, e.g. the source TTF)
import path from 'node:path';
import type { AdminMaster } from '../admin-master/build.ts';
import { arg, isMain } from '../lib/cli.ts';
import { readFileSync } from 'node:fs';
import { woff2ToTtf } from '../fonts/subset.ts';
import { openFont, openFontData, type OpenFont } from '../lib/font.ts';
import { readJson, writeJson, writeText } from '../lib/io.ts';
import { OUT, PIPELINE_DIR, REPORT, ROOT } from '../lib/paths.ts';

export const RANGES = ['compact', 'mobile', 'tablet', 'desktop'] as const;
export type Range = (typeof RANGES)[number];
export type PerRange<T> = Record<Range, T>;

/** DESIGN-SPEC §10.4 `display-xl` (tokens-jatra.json type.roles.display-xl). */
export const DISPLAY_XL = {
  wght: 700,
  /** Font size per range, px (320, 390, tablet, desktop). */
  size: { compact: 56, mobile: 68, tablet: 88, desktop: 100 } as PerRange<number>,
  /** Measure per range, px: 320 − 2×16 − 24 overlap; 390 − 2×24 − 24; tablet; desktop column. */
  measure: { compact: 264, mobile: 318, tablet: 480, desktop: 472 } as PerRange<number>,
  wdth: { min: 75, max: 100 },
} as const;

/** The variable source (wght 100–800, wdth 75–125): the design lead's Chrome reference. */
export const SOURCE_FONT = path.join(PIPELINE_DIR, 'fonts', 'source', 'AnekBangla[wdth,wght].ttf');

/** The shipped display subsets (`pnpm fonts`): what name-fit measures by default. */
export const DEFAULT_FONTS = {
  bn: path.join(ROOT, 'public', 'fonts', 'brac-anek-display-bn.woff2'),
  en: path.join(ROOT, 'public', 'fonts', 'brac-anek-display-latin.woff2'),
} as const;

/** Opens a TTF/OTF, or a woff2 decoded back to TrueType (HarfBuzz reads no woff2). */
export async function loadFont(file: string): Promise<OpenFont> {
  if (!file.endsWith('.woff2')) return openFont(file);
  return openFontData(await woff2ToTtf(readFileSync(file)), file);
}

export interface Fit {
  /** wdth per range (font-stretch %, 75–100). */
  wdth: PerRange<number>;
  /** px override per range; null = the role size. Only when even wdth 75 overflows. */
  size: PerRange<number | null>;
  /** Shaped advance width at the chosen wdth and size, px (rounded to 0.1). */
  width: PerRange<number>;
}

type FontInfo = { file: string; family: string; upem: number };

export interface NameFitFile {
  v: 1;
  /** The font the Bangla names were measured in. */
  font: FontInfo;
  /** The font the English names were measured in. */
  font_en: FontInfo;
  role: typeof DISPLAY_XL;
  /** In district id order (an array: a Record would put "10" before "01"). */
  districts: { id: string; name: { bn: string; en: string }; bn: Fit; en: Fit }[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Fits one name into each range's measure. */
export function fitName(font: OpenFont, text: string, role = DISPLAY_XL): Fit {
  if (!font.covers(text)) throw new Error(`${path.basename(font.file)} lacks glyphs for "${text}"`);
  const { min, max } = role.wdth;
  const at = (size: number, wdth: number) => font.measure(text, size, { wght: role.wght, wdth });
  const fit: Fit = {
    wdth: { compact: max, mobile: max, tablet: max, desktop: max },
    size: { compact: null, mobile: null, tablet: null, desktop: null },
    width: { compact: 0, mobile: 0, tablet: 0, desktop: 0 },
  };
  for (const r of RANGES) {
    const S = role.size[r];
    const M = role.measure[r];
    const w100 = at(S, max);
    const w75 = at(S, min);
    let wdth: number = max;
    let size = S;
    if (w100 > M) {
      if (w75 > M) {
        wdth = min;
        size = Math.floor((S * M) / w75);
      } else {
        wdth = Math.floor(min + ((max - min) * (M - w75)) / (w100 - w75));
      }
    }
    // Check by shaping: the linear estimate can be a unit off either way (the axis is not
    // perfectly linear), so settle on the widest whole wdth that fits.
    while (wdth > min && at(size, wdth) > M) wdth--;
    while (wdth < max && size === S && at(size, wdth + 1) <= M) wdth++;
    while (at(size, wdth) > M) size--;
    fit.wdth[r] = wdth;
    fit.size[r] = size === S ? null : size;
    fit.width[r] = round1(at(size, wdth));
  }
  return fit;
}

const fontInfo = (font: OpenFont): FontInfo => ({
  file: path.relative(ROOT, font.file).split(path.sep).join('/'),
  family: font.familyName,
  upem: font.upem,
});

export function buildNameFit(master: AdminMaster, font: OpenFont, fontEn = font): NameFitFile {
  const districts = [...master.districts]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((d) => {
      if (!d.name.bn) throw new Error(`district ${d.id} has no Bangla name`);
      return {
        id: d.id,
        name: { bn: d.name.bn, en: d.name.en },
        bn: fitName(font, d.name.bn),
        en: fitName(fontEn, d.name.en),
      };
    });
  return {
    v: 1,
    font: fontInfo(font),
    font_en: fontInfo(fontEn),
    role: DISPLAY_XL,
    districts,
  };
}

/** The contract's DistrictCore.name_fit for one district (CR-3). */
export function contractNameFit(file: NameFitFile, districtId: string) {
  const d = file.districts.find((x) => x.id === districtId);
  if (!d) throw new Error(`no name-fit for district ${districtId}`);
  const pick = (f: Fit) => ({ wdth: f.wdth, size: f.size });
  return { bn: pick(d.bn), en: pick(d.en) };
}

export function nameFitReport(file: NameFitFile): string {
  const rows = file.districts.map((d) => [d.id, d] as const);
  const lines = [
    '# Name-fit',
    '',
    `Generated by \`data-pipeline/name-fit/build.ts\` with HarfBuzz from \`${file.font.file}\` (${file.font.family}; Bangla) and \`${file.font_en.file}\` (${file.font_en.family}; English). ` +
      `Role display-xl: wght ${file.role.wght}; size ${RANGES.map((r) => `${r} ${file.role.size[r]}px`).join(', ')}; ` +
      `measure ${RANGES.map((r) => `${r} ${file.role.measure[r]}px`).join(', ')}. wdth ${file.role.wdth.min}–${file.role.wdth.max}.`,
    '',
    'Re-run whenever the font changes (the self-hosted subset, or Kohinoor if BRAC licenses it).',
    '',
  ];
  for (const lang of ['bn', 'en'] as const) {
    lines.push(`## ${lang === 'bn' ? 'Bangla' : 'English'}`, '');
    for (const r of RANGES) {
      const at100 = rows.filter(([, d]) => d[lang].wdth[r] === 100).length;
      const condensed = rows
        .filter(([, d]) => d[lang].wdth[r] < 100 || d[lang].size[r] !== null)
        .map(
          ([, d]) =>
            `${d.name[lang]} ${d[lang].wdth[r]}${d[lang].size[r] !== null ? ` at ${d[lang].size[r]}px` : ''}`,
        );
      lines.push(
        `- ${r}: ${at100} of ${rows.length} at 100${condensed.length ? `; condensed: ${condensed.join(', ')}` : ''}.`,
      );
    }
    lines.push('');
  }
  lines.push(
    '## All districts',
    '',
    '| id | bn | wdth bn (c/m/t/d) | en | wdth en (c/m/t/d) | en size overrides |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows.map(([id, d]) => {
      const w = (f: Fit) => RANGES.map((r) => f.wdth[r]).join(' / ');
      const s = RANGES.filter((r) => d.en.size[r] !== null)
        .map((r) => `${r} ${d.en.size[r]}px`)
        .join(', ');
      return `| ${id} | ${d.name.bn} | ${w(d.bn)} | ${d.name.en} | ${w(d.en)} | ${s || '—'} |`;
    }),
    '',
  );
  return lines.join('\n');
}

export async function main(): Promise<NameFitFile> {
  const master = readJson<AdminMaster>(OUT.adminMaster);
  const one = arg('font');
  const font = await loadFont(one ?? DEFAULT_FONTS.bn);
  const fontEn = await loadFont(arg('font-en') ?? one ?? DEFAULT_FONTS.en);
  const file = buildNameFit(master, font, fontEn);
  writeJson(OUT.nameFit, file, true);
  writeText(REPORT.nameFit, nameFitReport(file));
  const all = file.districts;
  const min = (lang: 'bn' | 'en') =>
    Math.min(...all.flatMap((d) => RANGES.map((r) => d[lang].wdth[r])));
  const overrides = all.flatMap((d) => RANGES.filter((r) => d.en.size[r] !== null)).length;
  console.log(
    `name-fit: ${all.length} districts; min wdth bn ${min('bn')}, en ${min('en')}; ${overrides} English size overrides`,
  );
  return file;
}

if (isMain(import.meta.url)) await main();
