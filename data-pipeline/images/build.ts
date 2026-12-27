// Step 6: BRAC's photos and report PDFs, dropped into data-pipeline/sources/ by filename
// convention (docs/handoff/BRAC-INTAKE.md), become the media the fixtures point at.
//
//   node data-pipeline/images/build.ts     (pnpm data:images; part of pnpm data:build)
//
// Photos: sources/photos/<slot id>.<jpg|jpeg|png|webp|tif|tiff>, optional sidecar
// <slot id>.json {alt: {bn, en}, credit, focal: {x, y}, consent_on_file}. The slot id is the id
// of the thing the photo belongs to, as the fixtures carry it: hero_82 (district hero),
// prg_82_1 (programme), ins_82_2 (institution), plc_82_1 (place), fod_82_1 (food),
// awd_82_2026_1 (award winner). Each photo becomes AVIF, WebP and JPEG at the contract widths
// (360, 480, 800, 1200, 1680; never wider than the source) in out/media/img/, plus a contract
// `Image` (intrinsic width/height, dominant colour, focal, alt, credit) in out/media.json.
//
// Report PDFs: sources/reports/<document id>.pdf (doc_82_2024_district), optional sidecar
// <document id>.json {access: public|staff|restricted, language: bn|en}. Copied to
// out/media/docs/ with their byte size and page count.
//
// The fixtures step reads out/media.json: a slot with media gets it, and its placeholder
// disappears from data-pipeline/placeholders.json. No sources → an empty media.json.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import path from 'node:path';
import { isMain } from '../lib/cli.ts';
import { writeJson } from '../lib/io.ts';
import { OUT_DIR, SOURCES_DIR } from '../lib/paths.ts';

export const PHOTO_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff'] as const;
/** ImageVariant.w (api/schemas/common.yaml). */
export const WIDTHS = [360, 480, 800, 1200, 1680] as const;
export const FORMATS = ['avif', 'webp', 'jpeg'] as const;
const EXT = { avif: 'avif', webp: 'webp', jpeg: 'jpg' } as const;

/**
 * Photo slots (DESIGN-SPEC §2.6). `minWidth` is the narrowest source that still fills the
 * slot's largest rendered size at 2x; a narrower photo is used but flagged in placeholders.json.
 */
export const SLOTS = {
  hero: {
    prefix: 'hero_',
    ratio: '3:4',
    minWidth: 1680,
    use: 'district hero (full-bleed 3:4 on phones, 58% width on desktop)',
  },
  programme: { prefix: 'prg_', ratio: '4:5', minWidth: 1200, use: 'programme feature' },
  award: { prefix: 'awd_', ratio: '4:5', minWidth: 1200, use: 'award winner portrait' },
  place: { prefix: 'plc_', ratio: '4:5', minWidth: 1200, use: 'place card' },
  food: { prefix: 'fod_', ratio: '4:5', minWidth: 1200, use: 'food card' },
  institution: {
    prefix: 'ins_',
    ratio: '1:1',
    minWidth: 480,
    use: 'institution thumbnail (96–120px)',
  },
} as const;
export type SlotKind = keyof typeof SLOTS;

export function slotOf(id: string): SlotKind | null {
  for (const [kind, s] of Object.entries(SLOTS))
    if (id.startsWith(s.prefix)) return kind as SlotKind;
  return null;
}

export const MEDIA_URL = '/mock-media';

export interface ContractImage {
  id: string;
  width: number;
  height: number;
  alt: { bn: string; en: string | null };
  credit: string | null;
  focal: { x: number; y: number };
  dominant_color: string;
  consent_on_file: boolean;
  variants: { w: number; format: (typeof FORMATS)[number]; url: string }[];
}

export type DocAccess = 'public' | 'staff' | 'restricted';

export interface MediaDoc {
  url: string;
  bytes: number;
  pages: number | null;
  access: DocAccess;
  language: 'bn' | 'en';
}

export interface MediaWarning {
  id: string;
  file: string;
  problem: string;
}

export interface MediaFile {
  v: 1;
  images: Record<string, ContractImage>;
  docs: Record<string, MediaDoc>;
  /** Things the photo or PDF still needs (missing alt, too small, no consent...). */
  warnings: MediaWarning[];
}

export const emptyMedia = (): MediaFile => ({ v: 1, images: {}, docs: {}, warnings: [] });

type PhotoSidecar = {
  alt?: { bn?: string; en?: string | null };
  credit?: string | null;
  focal?: { x: number; y: number };
  consent_on_file?: boolean;
};
type DocSidecar = { access?: DocAccess; language?: 'bn' | 'en' };
const ACCESS: readonly DocAccess[] = ['public', 'staff', 'restricted'];

const ID = /^[A-Za-z0-9_-]+$/;
const ALT_MAX = 200;
const CREDIT_MAX = 80;
/** Alt text used until BRAC supplies one (the photo is listed in placeholders.json). */
export const PLACEHOLDER_ALT = 'ছবি (বিবরণ আসছে)';
const hex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
const codePoints = (s: string) => [...s].length;
function readSidecar<T>(file: string): T | null {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) as T;
  } catch (e) {
    throw new Error(`${file} is not valid JSON: ${(e as Error).message}`, { cause: e });
  }
}

/** Rough page count: PDF page objects ("/Type /Page", not "/Pages"). */
export function pdfPages(pdf: Buffer): number | null {
  const n = pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g)?.length ?? 0;
  return n > 0 ? n : null;
}

export async function buildMedia(sourcesDir: string, outDir: string): Promise<MediaFile> {
  const media = emptyMedia();
  const imgOut = path.join(outDir, 'media', 'img');
  const docOut = path.join(outDir, 'media', 'docs');
  rmSync(path.join(outDir, 'media'), { recursive: true, force: true });

  const photosDir = path.join(sourcesDir, 'photos');
  const photos = existsSync(photosDir)
    ? readdirSync(photosDir).filter((f) =>
        PHOTO_EXT.includes(path.extname(f).toLowerCase() as never),
      )
    : [];
  if (photos.length) {
    mkdirSync(imgOut, { recursive: true });
    // Loaded only when there are photos: sharp is a build-time devDependency (Decision 15).
    const { default: sharp } = await import('sharp');
    sharp.cache(false); // libvips' cache keeps files open (locked on Windows)
    for (const file of photos.sort()) {
      const id = path.basename(file, path.extname(file));
      const warn = (problem: string) =>
        media.warnings.push({ id, file: `photos/${file}`, problem });
      if (!ID.test(id)) {
        warn('file name is not a slot id (letters, digits, _ and - only); skipped');
        continue;
      }
      const kind = slotOf(id);
      if (!kind)
        warn(
          `unknown slot prefix (expected ${Object.values(SLOTS)
            .map((s) => s.prefix)
            .join(', ')})`,
        );
      if (media.images[id]) {
        warn(`a second photo for ${id}; only the first (${id}.*, in name order) is used`);
        continue;
      }
      const src = path.join(photosDir, file);
      const side = readSidecar<PhotoSidecar>(path.join(photosDir, `${id}.json`));
      // Decode once, upright (EXIF orientation applied) and in sRGB; every variant and the
      // stats come from this buffer, and the source file is released straight away.
      let decoded: { data: Buffer; info: { width: number; height: number; channels: number } };
      try {
        decoded = await sharp(src)
          .rotate()
          .toColourspace('srgb')
          .raw()
          .toBuffer({ resolveWithObject: true });
      } catch (e) {
        warn(`could not read the image (${(e as Error).message}); skipped`);
        continue;
      }
      const { width, height, channels } = decoded.info;
      const raw = { raw: { width, height, channels: channels as 1 | 2 | 3 | 4 } };
      if (kind && width < SLOTS[kind].minWidth)
        warn(
          `${width}px wide; the ${kind} slot needs at least ${SLOTS[kind].minWidth}px (brand originals are 4000×3000)`,
        );
      const { dominant } = await sharp(decoded.data, raw).stats();
      const widths = WIDTHS.filter((w) => w <= width);
      if (!widths.length) widths.push(WIDTHS[0]);
      const variants: ContractImage['variants'] = [];
      for (const w of widths) {
        for (const format of FORMATS) {
          const name = `${id}-${w}.${EXT[format]}`;
          let img = sharp(decoded.data, raw).resize({ width: w, withoutEnlargement: true });
          img =
            format === 'avif'
              ? img.avif({ quality: 50, effort: 4 })
              : format === 'webp'
                ? img.webp({ quality: 75, effort: 4 })
                : img.jpeg({ quality: 78, mozjpeg: true, progressive: true });
          await img.toFile(path.join(imgOut, name));
          variants.push({ w, format, url: `${MEDIA_URL}/img/${name}` });
        }
      }
      // Contract limits (api/schemas/common.yaml Image): alt LText200, credit 80, focal 0–1.
      let altBn = side?.alt?.bn?.trim() || null;
      let altEn = side?.alt?.en?.trim() || null;
      if (!altBn) warn('no alt text (sidecar alt.bn); a placeholder alt is used');
      for (const [lang, alt] of [
        ['bn', altBn],
        ['en', altEn],
      ] as const) {
        if (alt && codePoints(alt) > ALT_MAX) {
          warn(`alt.${lang} is ${codePoints(alt)} code points (limit ${ALT_MAX}); not used`);
          if (lang === 'bn') altBn = null;
          else altEn = null;
        }
      }
      let credit = side?.credit?.trim() || null;
      if (!credit) warn('no photo credit (sidecar credit)');
      else if (codePoints(credit) > CREDIT_MAX) {
        warn(`credit is ${codePoints(credit)} code points (limit ${CREDIT_MAX}); not used`);
        credit = null;
      }
      const f = side?.focal;
      const focalOk = !!f && [f.x, f.y].every((n) => typeof n === 'number' && n >= 0 && n <= 1);
      if (f && !focalOk) warn('focal must be {x, y} between 0 and 1; the centre is used');
      if (side?.consent_on_file !== true)
        warn(
          'consent_on_file is not true: the server must not publish a photo of people without recorded consent',
        );
      media.images[id] = {
        id: `img_${id}`.slice(0, 64),
        width,
        height,
        alt: { bn: altBn ?? PLACEHOLDER_ALT, en: altEn },
        credit,
        focal: focalOk && f ? { x: f.x, y: f.y } : { x: 0.5, y: 0.5 },
        dominant_color: `#${hex(dominant.r)}${hex(dominant.g)}${hex(dominant.b)}`,
        consent_on_file: side?.consent_on_file === true,
        variants,
      };
    }
  }

  const reportsDir = path.join(sourcesDir, 'reports');
  const pdfs = existsSync(reportsDir)
    ? readdirSync(reportsDir).filter((f) => path.extname(f).toLowerCase() === '.pdf')
    : [];
  if (pdfs.length) mkdirSync(docOut, { recursive: true });
  for (const file of pdfs.sort()) {
    const id = path.basename(file, path.extname(file));
    if (!ID.test(id) || !id.startsWith('doc_')) {
      media.warnings.push({
        id,
        file: `reports/${file}`,
        problem: 'file name is not a document id (doc_<district>_<year>_<scope>); skipped',
      });
      continue;
    }
    const src = path.join(reportsDir, file);
    const side = readSidecar<DocSidecar>(path.join(reportsDir, `${id}.json`));
    copyFileSync(src, path.join(docOut, `${id}.pdf`));
    const warn = (problem: string) => media.warnings.push({ id, file: `reports/${file}`, problem });
    const access = side?.access && ACCESS.includes(side.access) ? side.access : 'public';
    if (!side?.access)
      warn('no access tier (sidecar access: public | staff | restricted); public assumed');
    else if (access !== side.access)
      warn(`access "${side.access}" is not public, staff or restricted; public assumed`);
    const language = side?.language === 'en' ? 'en' : 'bn';
    if (side?.language && side.language !== language)
      warn(`language "${side.language}" is not bn or en; bn assumed`);
    if (media.docs[id]) {
      warn(`a second file for ${id}; only the first is used`);
      continue;
    }
    copyFileSync(src, path.join(docOut, `${id}.pdf`));
    media.docs[id] = {
      url: `${MEDIA_URL}/docs/${id}.pdf`,
      bytes: statSync(src).size,
      pages: pdfPages(readFileSync(src)),
      access,
      language,
    };
  }
  return media;
}

export const MEDIA_JSON = path.join(OUT_DIR, 'media.json');

/** The media manifest the fixtures read (empty when the step has not run). */
export function readMedia(file = MEDIA_JSON): MediaFile {
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as MediaFile) : emptyMedia();
}

export async function main(): Promise<MediaFile> {
  const media = await buildMedia(SOURCES_DIR, OUT_DIR);
  writeJson(MEDIA_JSON, media, true);
  console.log(
    `images: ${Object.keys(media.images).length} photos, ${Object.keys(media.docs).length} PDFs, ${media.warnings.length} warnings → out/media.json (files in out/media/, git-ignored)`,
  );
  for (const w of media.warnings) console.log(`  ! ${w.file}: ${w.problem}`);
  return media;
}

if (isMain(import.meta.url)) await main();
