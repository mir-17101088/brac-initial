// Font access through HarfBuzz (harfbuzzjs, build time only): open a font file, read its
// variation axes, and measure the advance width of shaped text at given axis values.
import { readFileSync } from 'node:fs';
import * as hb from 'harfbuzzjs';

export interface Axis {
  tag: string;
  min: number;
  default: number;
  max: number;
}

export interface OpenFont {
  file: string;
  upem: number;
  axes: Record<string, Axis>;
  familyName: string;
  /** Advance width of `text` shaped at `sizePx`, in px, at the given axis values. */
  measure(text: string, sizePx: number, variations: Record<string, number>): number;
  /** Code points the font maps (to check a name is covered before trusting its width). */
  covers(text: string): boolean;
}

export function openFont(file: string): OpenFont {
  return openFontData(readFileSync(file), file);
}

/** Opens a TrueType/OpenType font already in memory (e.g. a decoded woff2); `file` labels it. */
export function openFontData(data: Buffer, file: string): OpenFont {
  const blob = new hb.Blob(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  const face = new hb.Face(blob, 0);
  const upem = face.upem;
  if (!upem) throw new Error(`${file} does not parse as an OpenType font`);
  const info = face.getAxisInfos();
  const axes: Record<string, Axis> = {};
  for (const [tag, a] of Object.entries(info))
    axes[tag] = { tag, min: a.min, default: a.default, max: a.max };
  const unicodes = new Set(face.collectUnicodes());
  let familyName = '';
  try {
    familyName = face.getName(1, 'en');
  } catch {
    familyName = '';
  }

  return {
    file,
    upem,
    axes,
    familyName,
    measure(text, sizePx, variations) {
      const font = new hb.Font(face);
      font.setScale(upem, upem);
      font.setVariations(
        Object.entries(variations).map(([tag, value]) => new hb.Variation(tag, value)),
      );
      const buf = new hb.Buffer();
      buf.addText(text);
      buf.guessSegmentProperties();
      hb.shape(font, buf);
      const advance = buf.getGlyphPositions().reduce((s, p) => s + p.xAdvance, 0);
      return (advance / upem) * sizePx;
    },
    covers(text) {
      return [...text].every((ch) => {
        const cp = ch.codePointAt(0) as number;
        // Joiners and spaces need no glyph of their own.
        return cp === 0x200c || cp === 0x200d || cp === 0x20 || unicodes.has(cp);
      });
    },
  };
}
