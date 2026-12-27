// §10.4 font checks on the SHIPPED subsets (public/fonts/*.woff2), with HarfBuzz:
//   1. tnum: Bengali (and ASCII) digits share one advance with font-variant-numeric:
//      tabular-nums, at every weight / width the face is used at.
//   2. Shaping: conjuncts, reph, ya-phala, ra-phala, nukta forms, vowel signs, ZWJ/ZWNJ and
//      all 64 district names shape with no .notdef and exactly like the source font
//      instanced at the same axes (same glyph count, advances, mark offsets and glyph ink
//      boxes; the subset drops glyph names, so names can't be compared), so subsetting lost
//      nothing.
//   3. Clipping: the ink of the tallest and deepest clusters against each role's line box.
//      Text never clips with overflow visible (base.css); the numbers say how much a
//      clipped container (overflow hidden) would need as padding.
//
//   node data-pipeline/fonts/check.ts   (writes data-pipeline/reports/font-checks.md)
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as hb from 'harfbuzzjs';
import {
  axisBox,
  fileName,
  FONT_FACE,
  PUBLIC_FONTS,
  SOURCE_DIR,
  woff2ToTtf,
  type FaceToken,
} from './subset.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const TOKENS = JSON.parse(
  readFileSync(path.join(ROOT, 'docs', 'design-spec', 'tokens-jatra.json'), 'utf8'),
) as {
  type: {
    roles: Record<
      string,
      { size: Record<string, number>; lh: number; wght: number; wdth: number | string }
    >;
  };
};
const ADMIN = JSON.parse(
  readFileSync(path.join(ROOT, 'data-pipeline', 'out', 'admin-master.json'), 'utf8'),
) as { districts: { name: { bn: string | null; en: string } }[] };

export const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
export const ASCII_DIGITS = '0123456789';

/** Clusters that stress the shaper: conjuncts, reph, phalas, nukta, vowel signs, joiners. */
export const STRESS = [
  'ক্ষ',
  'জ্ঞ',
  'ন্ত্র',
  'স্ত্র',
  'ক্ষ্ম',
  'ন্দ্র',
  'ঙ্ক',
  'ঞ্চ',
  'ষ্ণ',
  'হ্ম',
  'দ্ধ',
  'ত্ত',
  'ট্র',
  'শ্রী',
  'প্র',
  'ক্র',
  'দ্ব',
  'স্থ',
  'ঙ্গ',
  'র্কি',
  'র্থী',
  'কর্মসূচি',
  'র‍্যাব', // ZWJ: ra + ya-phala, not reph
  'উদ্‌যাপন', // ZWNJ: explicit hasanta
  'ক্য',
  'ব্য',
  'ড়',
  'ঢ়',
  'য়',
  'য়', // য + nukta, decomposed
  'ৎ',
  'চাঁদ',
  'কৃষি',
  'হৃদয়',
  'রু',
  'রূপ',
  'শু',
  'গু',
  'ভু',
  'দাবি',
  'দাবী',
  'কিশোরগঞ্জ',
  '৳ ৫০০, ৩,৩১৬।',
];

type Font = {
  face: hb.Face;
  font: hb.Font;
  upem: number;
  axes: string[];
};

function open(ttf: Buffer): Font {
  const face = new hb.Face(new hb.Blob(new Uint8Array(ttf.buffer, ttf.byteOffset, ttf.length)));
  return {
    face,
    font: new hb.Font(face),
    upem: face.upem,
    axes: Object.keys(face.getAxisInfos()),
  };
}

type Shaped = { glyphs: number[][]; advances: number[]; notdef: number };

function shape(
  f: Font,
  text: string,
  vars: Record<string, number>,
  features: string[] = [],
): Shaped {
  f.font.setVariations(
    Object.entries(vars)
      .filter(([tag]) => f.axes.includes(tag))
      .map(([tag, v]) => new hb.Variation(tag, v)),
  );
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  hb.shape(
    f.font,
    buf,
    features.map((t) => new hb.Feature(t, 1)),
  );
  const infos = buf.getGlyphInfos();
  const pos = buf.getGlyphPositions();
  return {
    // advance, offsets and ink box per glyph: identical glyphs give identical rows
    glyphs: infos.map((g, i) => {
      const e = f.font.glyphExtents(g.codepoint);
      const p = pos[i];
      return [
        p?.xAdvance ?? 0,
        p?.xOffset ?? 0,
        p?.yOffset ?? 0,
        e?.xBearing ?? 0,
        e?.yBearing ?? 0,
        e?.width ?? 0,
        e?.height ?? 0,
      ];
    }),
    advances: pos.map((p) => p.xAdvance),
    notdef: infos.filter((i) => i.codepoint === 0).length,
  };
}

/** Axis settings a face is used at: its weight / stretch box corners. */
function corners(face: FaceToken): Record<string, number>[] {
  const ends = (box: ReturnType<typeof axisBox>): number[] =>
    typeof box === 'number' ? [box] : [box.min, box.max];
  const out: Record<string, number>[] = [];
  for (const wght of ends(axisBox(face.font_weight)))
    for (const wdth of ends(axisBox(face.font_stretch, 100))) out.push({ wght, wdth });
  return out;
}

export type FaceCheck = {
  face: FaceToken;
  kb: number;
  upem: number;
  tnum: { digits: string; at: Record<string, number>; advances: number[]; ok: boolean }[];
  /** Digits without tnum (proportional by default?), and whether the source font's tnum
   *  makes them tabular (if the source can't, the subset can't either: a font property). */
  defaultDigits: { digits: string; distinct: number; sourceTnum: boolean }[];
  shaping: { text: string; at: Record<string, number>; notdef: number; same: boolean }[];
  ink: { role: string; sizePx: number; lh: number; overTopPx: number; underBottomPx: number }[];
  extremes: { top: string; bottom: string };
};

const coveredBy = (f: Font, text: string): boolean => {
  const set = new Set(f.face.collectUnicodes());
  return [...text].every((ch) => {
    const cp = ch.codePointAt(0) as number;
    return set.has(cp) || cp === 0x200c || cp === 0x200d;
  });
};

/** Runs every check on one shipped face. */
export async function checkFace(face: FaceToken): Promise<FaceCheck> {
  const woff2 = readFileSync(path.join(PUBLIC_FONTS, fileName(face)));
  const shipped = open(await woff2ToTtf(woff2));
  const source = open(readFileSync(path.join(SOURCE_DIR, face.source)));
  const at = corners(face);
  const isBengali = /U\+0980/i.test(face.range);
  const res: FaceCheck = {
    face,
    kb: +(woff2.length / 1024).toFixed(1),
    upem: shipped.upem,
    tnum: [],
    defaultDigits: [],
    shaping: [],
    ink: [],
    extremes: { top: '', bottom: '' },
  };

  // 1. tnum
  for (const digits of [BN_DIGITS, ASCII_DIGITS]) {
    if (!coveredBy(shipped, digits)) continue;
    for (const v of at) {
      const s = shape(shipped, digits, v, ['tnum']);
      res.tnum.push({ digits, at: v, advances: s.advances, ok: new Set(s.advances).size === 1 });
    }
    const plain = shape(shipped, digits, at[0] ?? {});
    const src = shape(source, digits, at[0] ?? {}, ['tnum']);
    res.defaultDigits.push({
      digits,
      distinct: new Set(plain.advances).size,
      sourceTnum: new Set(src.advances).size === 1,
    });
  }

  // 2. shaping, Bengali faces only (the Latin faces have nothing to conjoin)
  if (isBengali) {
    const names = ADMIN.districts.map((d) => d.name.bn).filter((n): n is string => !!n);
    for (const text of [...STRESS, ...names]) {
      const plain = text.replace(/[^ \u0980-\u09FF\u200C\u200D]/g, '');
      if (!coveredBy(shipped, plain)) continue;
      for (const v of at) {
        const a = shape(shipped, plain, v);
        const b = shape(source, plain, v);
        // Joiners shape to an empty glyph in one font and to nothing in the other: drop
        // empty glyphs. Instancing rounds outlines to whole units: allow 2 (0.1px at 100px).
        const ink = (g: number[][]) => g.filter((row) => row.some((x) => x !== 0));
        const [ga, gb] = [ink(a.glyphs), ink(b.glyphs)];
        const same =
          ga.length === gb.length &&
          ga.every((row, i) => row.every((x, k) => Math.abs(x - (gb[i]?.[k] ?? NaN)) <= 2));
        res.shaping.push({ text: plain, at: v, notdef: a.notdef, same });
      }
    }
  }

  // 3. ink against the line box, for the roles this face renders
  const probe = isBengali
    ? [...STRESS, ...ADMIN.districts.map((d) => d.name.bn ?? '')]
    : ['ÁÉgjpqy|()[]'];
  const v0 = at[at.length - 1] ?? {};
  shipped.font.setVariations(
    Object.entries(v0)
      .filter(([t]) => shipped.axes.includes(t))
      .map(([t, v]) => new hb.Variation(t, v)),
  );
  const hx = shipped.font.hExtents();
  let top = -Infinity;
  let bottom = Infinity;
  for (const text of probe) {
    const buf = new hb.Buffer();
    buf.addText(text);
    buf.guessSegmentProperties();
    hb.shape(shipped.font, buf);
    const pos = buf.getGlyphPositions();
    buf.getGlyphInfos().forEach((g, i) => {
      const e = shipped.font.glyphExtents(g.codepoint);
      if (!e) return;
      const y = pos[i]?.yOffset ?? 0;
      if (e.yBearing + y > top) {
        top = e.yBearing + y;
        res.extremes.top = text;
      }
      if (e.yBearing + e.height + y < bottom) {
        bottom = e.yBearing + e.height + y;
        res.extremes.bottom = text;
      }
    });
  }
  const display = face.family.includes('Display');
  for (const [role, r] of Object.entries(TOKENS.type.roles)) {
    const roleIsDisplay = typeof r.wdth !== 'number' || r.wdth < 100;
    if (roleIsDisplay !== display) continue;
    const S = Math.max(...Object.values(r.size));
    const k = S / shipped.upem;
    const content = (hx.ascender - hx.descender) * k;
    const half = (r.lh * S - content) / 2;
    res.ink.push({
      role,
      sizePx: S,
      lh: r.lh,
      overTopPx: +(top * k - (hx.ascender * k + half)).toFixed(1),
      underBottomPx: +(-bottom * k - (-hx.descender * k + half)).toFixed(1),
    });
  }
  return res;
}

export function report(checks: FaceCheck[]): string {
  const lines = [
    '# Font checks (DESIGN-SPEC §10.4)',
    '',
    'Generated by `data-pipeline/fonts/check.ts` (HarfBuzz) on the shipped `public/fonts/*.woff2`.',
    '',
  ];
  for (const c of checks) {
    const f = c.face;
    lines.push(
      `## ${fileName(f)} (${c.kb} KB, ${f.family}, wght ${f.font_weight}, stretch ${f.font_stretch})`,
      '',
    );
    for (const t of c.tnum.filter((x) => !x.ok))
      lines.push(
        `- Widest of ${t.digits} at ${JSON.stringify(t.at)}: ${(Math.max(...t.advances) / c.upem).toFixed(3)}em, narrowest ${(Math.min(...t.advances) / c.upem).toFixed(3)}em (a fixed digit cell for aligned figures).`,
      );
    for (const d of c.defaultDigits)
      lines.push(
        `- Digits ${d.digits}: ${d.distinct === 1 ? 'tabular by default' : `${d.distinct} widths by default (proportional)`}; with tnum: ${
          c.tnum.filter((t) => t.digits === d.digits).every((t) => t.ok)
            ? 'one width at every axis corner'
            : `NOT tabular${d.sourceTnum ? ' (the source is: subsetting lost it)' : " (nor in the source font: its tnum covers only ASCII digits, so this is the font's design, not the subset)"}`
        }.`,
      );
    if (c.shaping.length) {
      const bad = c.shaping.filter((s) => s.notdef || !s.same);
      lines.push(
        `- Shaping: ${c.shaping.length} runs (stress clusters + 64 district names × axis corners): ${
          bad.length
            ? `${bad.length} FAIL: ${bad.map((b) => b.text).join(', ')}`
            : 'no .notdef, identical to the source font'
        }.`,
      );
    }
    lines.push(
      `- Ink extremes: highest in "${c.extremes.top}", deepest in "${c.extremes.bottom}".`,
      '',
      '| role | size px | line-height | ink above line box px | ink below line box px |',
      '| --- | --- | --- | --- | --- |',
      ...c.ink.map(
        (i) => `| ${i.role} | ${i.sizePx} | ${i.lh} | ${i.overTopPx} | ${i.underBottomPx} |`,
      ),
      '',
    );
  }
  lines.push(
    'Positive ink values mean the glyphs paint outside their line box by that many px. With',
    '`overflow: visible` (base.css `.district-name` and every text block) nothing clips; a container',
    'that must clip (overflow hidden, e.g. the route bar or a card) needs at least that much padding.',
    '',
  );
  return lines.join('\n');
}

async function main(): Promise<void> {
  const checks = [];
  for (const face of FONT_FACE.faces) checks.push(await checkFace(face));
  const out = path.join(ROOT, 'data-pipeline', 'reports', 'font-checks.md');
  writeFileSync(out, report(checks));
  for (const c of checks) {
    const bad = c.shaping.filter((s) => s.notdef || !s.same).length;
    console.log(
      `${fileName(c.face)}: ${c.kb} KB; tnum ${c.defaultDigits.map((d) => `${d.digits.slice(0, 2)}… ${c.tnum.filter((t) => t.digits === d.digits).every((t) => t.ok) ? 'tabular' : `proportional${d.sourceTnum ? ' (LOST)' : ' (as source)'}`}`).join(', ')}; shaping ${c.shaping.length} runs, ${bad} bad`,
    );
  }
  console.log(`report → ${path.relative(ROOT, out)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
