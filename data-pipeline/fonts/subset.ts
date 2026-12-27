// Subsets and instances the source fonts into public/fonts/ (DESIGN-SPEC §10.4, Decisions 6-8).
// Run: pnpm fonts   (= node data-pipeline/fonts/subset.ts; Node 24 strips the types)
//
// Inputs: data-pipeline/fonts/source/*.ttf (committed). The face list is
// docs/design-spec/tokens-jatra.json type.font_face.faces, the same list tokens.css's
// @font-face rules come from, so a face's file, unicode-range, weight and stretch can never
// drift from its CSS. Each face's font_weight / font_stretch descriptor is also its
// instancing box: "400 600" keeps a wght range, "700" pins it; "100%" pins wdth,
// "75% 100%" keeps the range.
//
// Never subset to "glyphs on the page": the contribute form takes free text, so each file
// keeps its whole unicode range plus every Bengali layout feature (subset-font's default is
// the equivalent of pyftsubset --layout-features='*'), so conjuncts, reph, ya-phala and
// vowel-sign positioning survive. The Bengali-range Anek files drop only the Latin-only
// features in font_face.drop_features_bn (fraction / superscript / case digit variants,
// ~3 KB); tnum stays.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as hb from 'harfbuzzjs';

type AxisRange = number | { min: number; max: number; default?: number };
type SubsetFont = (
  font: Buffer,
  text: string,
  opts: {
    targetFormat: 'woff2' | 'truetype';
    variationAxes?: Record<string, AxisRange>;
    keepFeatures?: string[];
    keepAllGlyphs?: boolean;
  },
) => Promise<Buffer>;

export const subsetFont = createRequire(import.meta.url)('subset-font') as SubsetFont;

export type FaceToken = {
  id: string;
  family: string;
  file: string;
  source: string;
  range: string;
  font_weight: string;
  font_stretch: string;
  preload?: boolean;
  budget_kb: number;
};

type FontFaceTokens = { faces: FaceToken[]; font_display: string; drop_features_bn: string[] };

// Paths, not URLs: under Vitest's jsdom environment `new URL` is jsdom's, which fs rejects.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
export const SOURCE_DIR = path.join(HERE, 'source');
export const PUBLIC_FONTS = path.join(ROOT, 'public', 'fonts');

/** The face list from tokens-jatra.json (the same values tokens.css's @font-face uses). */
export const FONT_FACE = (
  JSON.parse(readFileSync(path.join(ROOT, 'docs', 'design-spec', 'tokens-jatra.json'), 'utf8')) as {
    type: { font_face: FontFaceTokens };
  }
).type.font_face;

/** Expands "U+0020-007E, U+00A0" into the code points it names. */
export function rangeText(range: string): string {
  let text = '';
  for (const part of range.split(',')) {
    const m = /^\s*U\+([0-9A-F]+)(?:-([0-9A-F]+))?\s*$/i.exec(part);
    if (!m) throw new Error(`bad unicode-range part: ${part}`);
    const lo = parseInt(m[1] ?? '', 16);
    const hi = m[2] ? parseInt(m[2], 16) : lo;
    for (let cp = lo; cp <= hi; cp++) text += String.fromCodePoint(cp);
  }
  return text;
}

/** "400 600" -> {min 400, max 600}; "700" -> 700; "75% 100%" -> {min 75, max 100, default 100}. */
export function axisBox(descriptor: string, defaultValue?: number): AxisRange {
  const [lo, hi] = descriptor
    .split(/\s+/)
    .filter(Boolean)
    .map((v) => parseFloat(v));
  if (lo === undefined || Number.isNaN(lo)) throw new Error(`bad descriptor: ${descriptor}`);
  if (hi === undefined || hi === lo) return lo;
  return defaultValue === undefined
    ? { min: lo, max: hi }
    : { min: lo, max: hi, default: Math.min(Math.max(defaultValue, lo), hi) };
}

/** The fvar axes ([tag, min, max]) a face must end up with: the unpinned ones, source order. */
export function expectedAxes(face: FaceToken, sourceAxes: string[]): [string, number, number][] {
  const box: Record<string, AxisRange> = {
    wght: axisBox(face.font_weight),
    wdth: axisBox(face.font_stretch, 100),
  };
  return sourceAxes
    .map((tag) => [tag, box[tag]] as const)
    .filter((e): e is readonly [string, { min: number; max: number }] => typeof e[1] === 'object')
    .map(([tag, r]) => [tag, r.min, r.max]);
}

/** Reads the fvar axes ([tag, min, max]) of a TrueType/OpenType font. */
export function fvarAxes(ttf: Buffer): [string, number, number][] {
  const numTables = ttf.readUInt16BE(4);
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    if (ttf.toString('latin1', rec, rec + 4) !== 'fvar') continue;
    const at = ttf.readUInt32BE(rec + 8);
    const axesAt = at + ttf.readUInt16BE(at + 4);
    const count = ttf.readUInt16BE(at + 8);
    const size = ttf.readUInt16BE(at + 10);
    const fixed = (o: number): number => ttf.readInt32BE(o) / 65536;
    return Array.from({ length: count }, (_, k) => {
      const a = axesAt + k * size;
      return [ttf.toString('latin1', a, a + 4), fixed(a + 4), fixed(a + 12)];
    });
  }
  return [];
}

/** Every GSUB + GPOS feature tag in a font (the subset keeps all of them unless dropped). */
export function featureTags(font: Buffer): string[] {
  const face = new hb.Face(new hb.Blob(new Uint8Array(font.buffer, font.byteOffset, font.length)));
  return [
    ...new Set([...face.getTableFeatureTags('GSUB'), ...face.getTableFeatureTags('GPOS')]),
  ].sort();
}

/** Anek's Bengali-range files drop the Latin-only GSUB features; every other face keeps all. */
export function keepFeaturesFor(face: FaceToken, src: Buffer): string[] | undefined {
  const isAnekBengali = face.source.startsWith('AnekBangla') && /U\+0980/i.test(face.range);
  if (!isAnekBengali) return undefined;
  return featureTags(src).filter((t) => !FONT_FACE.drop_features_bn.includes(t));
}

export type Built = {
  face: FaceToken;
  woff2: Buffer;
  ttf: Buffer;
  axes: [string, number, number][];
};

/** Builds one face (woff2 for the site, TrueType twin for checks). */
export async function buildFace(face: FaceToken): Promise<Built> {
  const src = readFileSync(path.join(SOURCE_DIR, face.source));
  const opts = {
    variationAxes: { wght: axisBox(face.font_weight), wdth: axisBox(face.font_stretch, 100) },
    keepFeatures: keepFeaturesFor(face, src),
  };
  const text = rangeText(face.range);
  const ttf = await subsetFont(src, text, { ...opts, targetFormat: 'truetype' });
  const woff2 = await subsetFont(src, text, { ...opts, targetFormat: 'woff2' });
  return { face, woff2, ttf, axes: fvarAxes(ttf) };
}

/** Decodes a shipped woff2 back to TrueType (all glyphs, all features) for HarfBuzz checks. */
export async function woff2ToTtf(woff2: Buffer): Promise<Buffer> {
  return subsetFont(woff2, '', { targetFormat: 'truetype', keepAllGlyphs: true });
}

export const fileName = (face: FaceToken): string => face.file.replace(/^\/fonts\//, '');

async function main(): Promise<void> {
  mkdirSync(PUBLIC_FONTS, { recursive: true });
  let failed = false;
  for (const face of FONT_FACE.faces) {
    const built = await buildFace(face);
    const srcAxes = fvarAxes(readFileSync(path.join(SOURCE_DIR, face.source))).map((a) => a[0]);
    const expect = expectedAxes(face, srcAxes);
    const kb = (built.woff2.length / 1024).toFixed(1);
    console.log(
      `${fileName(face)}: ${kb} KB woff2 (budget ${face.budget_kb} KB), axes ${JSON.stringify(built.axes)}`,
    );
    if (JSON.stringify(built.axes) !== JSON.stringify(expect)) {
      console.error(`  axes differ from expected ${JSON.stringify(expect)}`);
      failed = true;
    }
    if (built.woff2.length > face.budget_kb * 1024) {
      console.error('  over budget');
      failed = true;
    }
    writeFileSync(path.join(PUBLIC_FONTS, fileName(face)), built.woff2);
  }
  if (failed) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
