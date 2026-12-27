import { describe, expect, it } from 'vitest';
import type { ApiImage } from '../types.ts';
import { pictureView, usefulWidths } from './image.ts';
import {
  codePointLength,
  fromPlain,
  hasEnglish,
  isLText,
  resolveLRich,
  resolveLText,
} from './ltext.ts';

const W = [360, 480, 800, 1200, 1680] as const;
const IMAGE: ApiImage = {
  id: 'img_sample',
  width: 4000,
  height: 3000,
  alt: { bn: 'নমুনা ছবি: রাজবাড়ী', en: 'Sample image: Rajbari' },
  credit: 'BRAC',
  focal: { x: 0.5, y: 0.3 },
  dominant_color: '#4D4F53',
  consent_on_file: true,
  variants: (['avif', 'webp', 'jpeg'] as const).flatMap((format) =>
    W.map((w) => ({ w, format, url: `/media/sample/${w}.${format === 'jpeg' ? 'jpg' : format}` })),
  ),
};

describe('usefulWidths', () => {
  it('keeps widths up to slot × min(DPR, 2) plus the next one up', () => {
    expect(usefulWidths(W, 390, 1)).toEqual([360, 480]);
    expect(usefulWidths(W, 390, 2)).toEqual([360, 480, 800]);
    expect(usefulWidths(W, 390, 3)).toEqual([360, 480, 800]); // DPR capped at 2
    expect(usefulWidths(W, 96, 2)).toEqual([360]);
    expect(usefulWidths(W, 1440, 2)).toEqual([...W]);
  });
});

describe('pictureView', () => {
  it('builds AVIF and WebP sources with a JPEG img', () => {
    const v = pictureView(IMAGE, { lang: 'bn', maxWidth: 390, dpr: 2, slot: 'hero' });
    expect(v.sources.map((s) => s.type)).toEqual(['image/avif', 'image/webp']);
    expect(v.sources[0]?.srcSet).toBe(
      '/media/sample/360.avif 360w, /media/sample/480.avif 480w, /media/sample/800.avif 800w',
    );
    expect(v.srcSet).toBe(
      '/media/sample/360.jpg 360w, /media/sample/480.jpg 480w, /media/sample/800.jpg 800w',
    );
    expect(v.src).toBe('/media/sample/480.jpg');
    expect(v.sizes).toBe('(max-width: 390px) 100vw, 390px');
    expect(v.ratioPadding).toBe('133.3333%');
    expect(v.objectPosition).toBe('50% 30%');
    expect(v.background).toBe('#4D4F53');
    expect([v.width, v.height]).toEqual([4000, 3000]);
    expect(v.alt).toEqual({ text: 'নমুনা ছবি: রাজবাড়ী', lang: undefined });
  });

  it("keeps the image's own ratio without a slot, and 1x widths under data saver", () => {
    const v = pictureView(IMAGE, { lang: 'en', maxWidth: 390, dpr: 1, sizes: '100vw' });
    expect(v.ratioPadding).toBe('75%');
    expect(v.srcSet).toBe('/media/sample/360.jpg 360w, /media/sample/480.jpg 480w');
    expect(v.sizes).toBe('100vw');
    expect(v.alt.text).toBe('Sample image: Rajbari');
  });

  it('falls back to WebP for the img when there is no JPEG', () => {
    const webpOnly = { ...IMAGE, variants: IMAGE.variants.filter((x) => x.format !== 'jpeg') };
    const v = pictureView(webpOnly, { lang: 'bn', maxWidth: 360, slot: 'square' });
    expect(v.src).toBe('/media/sample/360.webp');
    expect(v.sources.map((s) => s.type)).toEqual(['image/avif']);
    expect(v.ratioPadding).toBe('100%');
  });

  it('alt falls back to Bangla with lang="bn" in English mode', () => {
    const v = pictureView(
      { ...IMAGE, alt: { bn: 'নমুনা ছবি', en: null } },
      { lang: 'en', maxWidth: 390 },
    );
    expect(v.alt).toEqual({ text: 'নমুনা ছবি', lang: 'bn' });
  });
});

describe('LText helpers', () => {
  it('fromPlain renders a one-language post through the LText fallback', () => {
    expect(resolveLText(fromPlain('নমুনা লেখা', 'bn'), 'en')).toEqual({
      text: 'নমুনা লেখা',
      lang: 'bn',
    });
    expect(resolveLText(fromPlain('Sample note', 'en'), 'bn')).toEqual({
      text: 'Sample note',
      lang: 'en',
    });
    expect(resolveLText(fromPlain('Sample note', 'en'), 'en')).toEqual({
      text: 'Sample note',
      lang: undefined,
    });
  });

  it('resolveLRich follows the same fallback', () => {
    expect(resolveLRich({ bn: '<p>নমুনা</p>', en: null }, 'en')).toEqual({
      html: '<p>নমুনা</p>',
      lang: 'bn',
    });
    expect(resolveLRich(null, 'bn')).toEqual({ html: '', lang: undefined });
  });

  it('isLText and hasEnglish', () => {
    expect(isLText({ bn: 'ক', en: null })).toBe(true);
    expect(isLText({ bn: 'ক' })).toBe(false);
    expect(isLText('ক')).toBe(false);
    expect(hasEnglish({ bn: 'ক', en: ' ' })).toBe(false);
    expect(hasEnglish({ bn: 'ক', en: 'Rajbari' })).toBe(true);
  });

  it('counts code points like the contract', () => {
    expect(codePointLength('রাজবাড়ী')).toBe(8);
    expect(codePointLength('Rajbari')).toBe(7);
  });
});
