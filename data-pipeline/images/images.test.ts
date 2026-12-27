// @vitest-environment node
// The images step on generated files (no BRAC sources needed, so it runs on CI too).
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bundleSpec, makeValidator } from '../../tests/contract/spec.ts';
import {
  buildMedia,
  FORMATS,
  type MediaFile,
  PLACEHOLDER_ALT,
  pdfPages,
  slotOf,
  WIDTHS,
} from './build.ts';

const minimalPdf = (pages: number) =>
  Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Count ${pages} >> endobj\n` +
      Array.from({ length: pages }, (_, i) => `${i + 3} 0 obj << /Type /Page >> endobj\n`).join(
        '',
      ) +
      '%%EOF\n',
    'latin1',
  );

// libvips caches open files, which keeps them locked on Windows until the process exits.
sharp.cache(false);

describe('images step (sharp)', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'brac-images-'));
  const sources = path.join(root, 'sources');
  const out = path.join(root, 'out');
  let media: MediaFile;

  beforeAll(async () => {
    const photos = path.join(sources, 'photos');
    const reports = path.join(sources, 'reports');
    mkdirSync(photos, { recursive: true });
    mkdirSync(reports, { recursive: true });
    // A 1700×1200 hero (large enough for every width) in a flat brand-ish colour.
    await sharp({
      create: { width: 1700, height: 1200, channels: 3, background: { r: 0, g: 128, b: 128 } },
    })
      .jpeg()
      .toFile(path.join(photos, 'hero_82.jpg'));
    writeFileSync(
      path.join(photos, 'hero_82.json'),
      JSON.stringify({
        alt: { bn: 'পদ্মার পাড়ে রাজবাড়ী', en: 'Rajbari on the Padma' },
        credit: 'BRAC/Photographer',
        focal: { x: 0.3, y: 0.6 },
        consent_on_file: true,
      }),
    );
    // A small programme photo, stored rotated (EXIF orientation 6 = 90° clockwise).
    await sharp({
      create: { width: 600, height: 400, channels: 3, background: { r: 236, g: 0, b: 140 } },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toFile(path.join(photos, 'prg_82_1.jpg'));
    // Not a slot id, and an unknown prefix.
    writeFileSync(path.join(photos, 'my photo.jpg'), 'x');
    await sharp({ create: { width: 400, height: 400, channels: 3, background: '#000000' } })
      .png()
      .toFile(path.join(photos, 'zzz_1.png'));
    writeFileSync(path.join(photos, 'README.txt'), 'ignored');

    writeFileSync(path.join(reports, 'doc_82_2024_district.pdf'), minimalPdf(3));
    writeFileSync(
      path.join(reports, 'doc_82_2024_district.json'),
      JSON.stringify({ access: 'staff', language: 'bn' }),
    );
    writeFileSync(path.join(reports, 'doc_82_2023_division.pdf'), minimalPdf(1));
    writeFileSync(path.join(reports, 'annual report.pdf'), minimalPdf(1));

    media = await buildMedia(sources, out);
  }, 60_000);

  // Windows may still hold a just-written file for a moment; a leftover temp dir is harmless.
  afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

  it('names slots by prefix', () => {
    expect(slotOf('hero_82')).toBe('hero');
    expect(slotOf('awd_82_2026_1')).toBe('award');
    expect(slotOf('ins_82_3')).toBe('institution');
    expect(slotOf('zzz_1')).toBeNull();
  });

  it('makes every contract width up to the source, in AVIF, WebP and JPEG', async () => {
    const hero = media.images.hero_82;
    expect(hero).toBeDefined();
    if (!hero) return;
    expect([hero.width, hero.height]).toEqual([1700, 1200]);
    expect(hero.variants).toHaveLength(WIDTHS.length * FORMATS.length);
    for (const v of hero.variants) {
      const file = path.join(out, v.url.replace('/mock-media/', 'media/'));
      expect(existsSync(file), v.url).toBe(true);
      const meta = await sharp(file).metadata();
      expect(meta.width).toBe(v.w);
      expect(meta.format).toBe(
        v.format === 'jpeg' ? 'jpeg' : v.format === 'avif' ? 'heif' : 'webp',
      );
    }
  });

  it('takes alt, credit, focal and consent from the sidecar, and the dominant colour', () => {
    const hero = media.images.hero_82;
    expect(hero?.alt).toEqual({ bn: 'পদ্মার পাড়ে রাজবাড়ী', en: 'Rajbari on the Padma' });
    expect(hero?.credit).toBe('BRAC/Photographer');
    expect(hero?.focal).toEqual({ x: 0.3, y: 0.6 });
    expect(hero?.consent_on_file).toBe(true);
    // sharp bins colours into 16 levels per channel, so allow one bin either way.
    const rgb = (hero?.dominant_color ?? '#000000')
      .slice(1)
      .match(/../g)
      ?.map((h) => parseInt(h, 16));
    expect(rgb?.map((c, i) => Math.abs(c - [0, 128, 128][i]!) <= 16)).toEqual([true, true, true]);
    expect(media.warnings.filter((w) => w.id === 'hero_82')).toEqual([]);
  });

  it('applies EXIF rotation, skips widths above the source and flags what is missing', () => {
    const prg = media.images.prg_82_1;
    expect([prg?.width, prg?.height]).toEqual([400, 600]);
    expect([...new Set(prg?.variants.map((v) => v.w))]).toEqual([360]);
    expect(prg?.alt.bn).toBe(PLACEHOLDER_ALT);
    expect(prg?.consent_on_file).toBe(false);
    const problems = media.warnings.filter((w) => w.id === 'prg_82_1').map((w) => w.problem);
    expect(problems.join('\n')).toMatch(/400px wide; the programme slot needs at least 1200px/);
    expect(problems.join('\n')).toMatch(/no alt text/);
    expect(problems.join('\n')).toMatch(/consent_on_file/);
    expect(problems.join('\n')).toMatch(/no photo credit/);
  });

  it('skips bad file names and warns about unknown slots', () => {
    expect(media.images['my photo']).toBeUndefined();
    expect(media.warnings.some((w) => w.file === 'photos/my photo.jpg')).toBe(true);
    expect(media.warnings.some((w) => w.id === 'zzz_1' && /unknown slot/.test(w.problem))).toBe(
      true,
    );
  });

  it('copies report PDFs with size, page count and the sidecar tier', () => {
    expect(media.docs.doc_82_2024_district).toMatchObject({
      url: '/mock-media/docs/doc_82_2024_district.pdf',
      pages: 3,
      access: 'staff',
      language: 'bn',
    });
    expect(media.docs.doc_82_2024_district?.bytes).toBeGreaterThan(100);
    expect(existsSync(path.join(out, 'media', 'docs', 'doc_82_2024_district.pdf'))).toBe(true);
    expect(media.docs.doc_82_2023_division?.access).toBe('public');
    expect(
      media.warnings.some(
        (w) => w.id === 'doc_82_2023_division' && /no access tier/.test(w.problem),
      ),
    ).toBe(true);
    expect(media.docs['annual report']).toBeUndefined();
    expect(pdfPages(Buffer.from('not a pdf'))).toBeNull();
  });

  it('every image is a contract Image', () => {
    const validate = makeValidator(bundleSpec());
    for (const img of Object.values(media.images)) {
      expect(validate({ $ref: '#/components/schemas/Image' }, img), img.id).toBeNull();
    }
  });

  it('no sources folder → empty media', async () => {
    const empty = await buildMedia(path.join(root, 'nothing'), path.join(root, 'out2'));
    expect(empty).toEqual({ v: 1, images: {}, docs: {}, warnings: [] });
  });
});
