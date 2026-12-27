// Image → <picture> view model (ARCHITECTURE §3 "Image variants", §6 "Images";
// DESIGN-SPEC §2.6). ui/ResponsiveImage renders it; this file holds no DOM code.
import { resolveLText, type Lang, type ResolvedText } from '../../i18n/index.ts';
import type { ApiImage, ApiImageVariant } from '../types.ts';

/** DESIGN-SPEC §2.6 slot ratios, as height / width (the padding-bottom box). */
export const SLOT_RATIOS = {
  /** District hero, 3:4. */
  hero: 4 / 3,
  /** Featured district, award portrait, places, programme feature, story card: 4:5. */
  portrait: 5 / 4,
  /** Video poster, 16:9. */
  video: 9 / 16,
  /** Institution and upload thumbnails, 1:1. */
  square: 1,
} as const;
export type ImageSlot = keyof typeof SLOT_RATIOS;

export interface PictureSource {
  type: 'image/avif' | 'image/webp';
  srcSet: string;
}

export interface PictureView {
  /** `<source>` elements in preference order (AVIF, then WebP). Chrome 84 skips AVIF itself. */
  sources: PictureSource[];
  /** `<img src>`: JPEG when the server sent it (else the best format available). */
  src: string;
  /** `<img srcset>` in the same format as `src`. */
  srcSet: string;
  sizes: string;
  /** Intrinsic size for the `<img width/height>` attributes. */
  width: number;
  height: number;
  /** padding-bottom of the ratio box ("133.3333%"); no aspect-ratio on Chrome 87. */
  ratioPadding: string;
  /** From `focal`, for object-position on every crop. */
  objectPosition: string;
  /** dominant_color: the box fill before the photo loads (and under Save-Data). */
  background: string;
  alt: ResolvedText;
  credit: string | null;
}

export interface PictureOptions {
  lang: Lang;
  /** The widest the slot gets in CSS px (e.g. 390 for a full-bleed phone hero). */
  maxWidth: number;
  /** `<img sizes>`; defaults to "(max-width: {maxWidth}px) 100vw, {maxWidth}px". */
  sizes?: string;
  /** Crop to a DESIGN-SPEC slot ratio; omit to keep the image's own ratio. */
  slot?: ImageSlot;
  /** devicePixelRatio, capped at 2 (ARCHITECTURE §3). Pass 1 under Save-Data or data saver. */
  dpr?: number;
}

const MIME = { avif: 'image/avif', webp: 'image/webp', jpeg: 'image/jpeg' } as const;
type Format = keyof typeof MIME;

const trim = (n: number, dp: number) => String(Number(n.toFixed(dp)));

/**
 * The widths worth offering for a slot: everything up to slot width × min(DPR, 2), plus the
 * next width above it, so the largest needed size is served by a bigger file rather than an
 * upscaled smaller one. Wider files are dropped (they only cost data on old phones).
 */
export function usefulWidths(widths: readonly number[], maxWidth: number, dpr = 1): number[] {
  const sorted = [...new Set(widths)].sort((a, b) => a - b);
  const cap = maxWidth * Math.min(Math.max(dpr, 1), 2);
  const keep = sorted.filter((w) => w <= cap);
  const next = sorted.find((w) => w > cap);
  if (next !== undefined) keep.push(next);
  return keep;
}

function byFormat(variants: readonly ApiImageVariant[]): Map<Format, ApiImageVariant[]> {
  const m = new Map<Format, ApiImageVariant[]>();
  for (const v of variants) {
    const list = m.get(v.format) ?? [];
    list.push(v);
    m.set(v.format, list);
  }
  return m;
}

export function pictureView(image: ApiImage, opts: PictureOptions): PictureView {
  const keep = new Set(
    usefulWidths(
      image.variants.map((v) => v.w),
      opts.maxWidth,
      opts.dpr,
    ),
  );
  const formats = byFormat(image.variants.filter((v) => keep.has(v.w)));
  const srcSetOf = (list: readonly ApiImageVariant[]) =>
    [...list]
      .sort((a, b) => a.w - b.w)
      .map((v) => `${v.url} ${v.w}w`)
      .join(', ');

  const imgFormat: Format | undefined = (['jpeg', 'webp', 'avif'] as const).find((f) =>
    formats.has(f),
  );
  const imgList = imgFormat ? (formats.get(imgFormat) ?? []) : [];
  const sortedImg = [...imgList].sort((a, b) => a.w - b.w);
  const fallback =
    sortedImg.find((v) => v.w >= opts.maxWidth) ?? sortedImg[sortedImg.length - 1] ?? null;

  const sources: PictureSource[] = [];
  for (const f of ['avif', 'webp'] as const) {
    const list = formats.get(f);
    if (list && f !== imgFormat) sources.push({ type: MIME[f], srcSet: srcSetOf(list) });
  }

  const ratio = opts.slot ? SLOT_RATIOS[opts.slot] : image.height / image.width;
  return {
    sources,
    src: fallback?.url ?? '',
    srcSet: srcSetOf(imgList),
    sizes: opts.sizes ?? `(max-width: ${opts.maxWidth}px) 100vw, ${opts.maxWidth}px`,
    width: image.width,
    height: image.height,
    ratioPadding: `${trim(ratio * 100, 4)}%`,
    objectPosition: `${trim(image.focal.x * 100, 1)}% ${trim(image.focal.y * 100, 1)}%`,
    background: image.dominant_color,
    alt: resolveLText(image.alt, opts.lang),
    credit: image.credit,
  };
}
