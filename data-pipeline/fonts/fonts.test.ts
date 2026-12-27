// @vitest-environment node
// (wawoff2, which decodes the shipped woff2, rejects jsdom-realm typed arrays.)
// The shipped font files (public/fonts, committed) against tokens-jatra.json and §10.4.
// Needs no git-ignored sources: the source TTFs and the admin master are committed.
import path from 'node:path';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { checkFace, type FaceCheck } from './check.ts';
import {
  expectedAxes,
  fileName,
  FONT_FACE,
  fvarAxes,
  PUBLIC_FONTS,
  SOURCE_DIR,
  woff2ToTtf,
} from './subset.ts';

const checks: FaceCheck[] = [];
for (const face of FONT_FACE.faces) checks.push(await checkFace(face));

describe('shipped fonts (Decisions 6-8)', () => {
  test('one file per face, and no stray files', () => {
    const files = readdirSync(PUBLIC_FONTS).filter((f) => f.endsWith('.woff2'));
    // The app's own font came later and is not made by this pipeline (AnekBangla-OFL.txt).
    expect(files.sort()).toEqual(['anek-bangla.woff2', ...FONT_FACE.faces.map(fileName)].sort());
  });

  test.each(FONT_FACE.faces.map((f) => [f.id, f] as const))('%s is within budget', (_, face) => {
    const kb = readFileSync(path.join(PUBLIC_FONTS, fileName(face))).length / 1024;
    expect(kb).toBeLessThanOrEqual(face.budget_kb);
  });

  test.each(FONT_FACE.faces.map((f) => [f.id, f] as const))(
    '%s has the axes its descriptors promise',
    async (_, face) => {
      const ttf = await woff2ToTtf(readFileSync(path.join(PUBLIC_FONTS, fileName(face))));
      const src = fvarAxes(readFileSync(path.join(SOURCE_DIR, face.source))).map((a) => a[0]);
      expect(fvarAxes(ttf)).toEqual(expectedAxes(face, src));
    },
  );

  test('the text face is the only preload and has wdth pinned at 100', () => {
    const pre = FONT_FACE.faces.filter((f) => f.preload);
    expect(pre.map((f) => f.id)).toEqual(['text-bn']);
    expect(pre[0]?.font_stretch).toBe('100%');
  });

  test('U+0020, ASCII punctuation and digits live in the Bengali text face (Decision 7)', () => {
    const latin = FONT_FACE.faces.find((f) => f.id === 'text-latin');
    const bn = FONT_FACE.faces.find((f) => f.id === 'text-bn');
    expect(latin?.range).toBe('U+0041-005A, U+0061-007A');
    expect(bn?.range).toMatch(/^U\+0020-0040, U\+005B-0060, U\+007B-007E,/);
  });

  test('Noto Sans Bengali is wired as the second Bangla family', () => {
    const tokens = JSON.parse(
      readFileSync(
        path.resolve(PUBLIC_FONTS, '..', '..', 'docs/design-spec/tokens-jatra.json'),
        'utf8',
      ),
    ) as { type: { families: Record<string, string> } };
    expect(tokens.type.families.text).toMatch(/^'BRAC Anek', 'BRAC Noto Bengali',/);
    expect(tokens.type.families.display).toMatch(
      /^'BRAC Anek Display', 'BRAC Anek', 'BRAC Noto Bengali',/,
    );
  });
});

describe('§10.4 checks on the shipped subsets', () => {
  test.each(checks.filter((c) => c.shaping.length).map((c) => [c.face.id, c] as const))(
    '%s: conjuncts, reph, phalas, nukta, vowel signs and all 64 names shape like the source',
    (_, c) => {
      expect(c.shaping.filter((s) => s.notdef > 0)).toEqual([]);
      expect(c.shaping.filter((s) => !s.same)).toEqual([]);
    },
  );

  test.each(checks.map((c) => [c.face.id, c] as const))(
    '%s: tnum is tabular wherever the source font has it',
    (_, c) => {
      for (const d of c.defaultDigits) {
        const ok = c.tnum.filter((t) => t.digits === d.digits).every((t) => t.ok);
        expect(ok, d.digits).toBe(d.sourceTnum);
      }
    },
  );

  test('Anek’s Bengali digits are proportional even with tnum (font design; see font-checks.md)', () => {
    const anek = checks.find((c) => c.face.id === 'text-bn');
    expect(anek?.defaultDigits.find((d) => d.digits.startsWith('০'))?.sourceTnum).toBe(false);
  });

  test('the report is committed', () => {
    expect(
      existsSync(path.resolve(PUBLIC_FONTS, '..', '..', 'data-pipeline/reports/font-checks.md')),
    ).toBe(true);
  });
});
