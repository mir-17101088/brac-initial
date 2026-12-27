import { GLYPHS, type GlyphName } from './glyphs.ts';
import styles from './icons.module.css';

export interface GlyphProps {
  name: GlyphName;
  /** Rendered size in px (the path stays on the 24 grid). Default 24. */
  size?: number;
  /** Stroke width on the 24 grid. Default 1.75; image placeholders use 1.5. */
  stroke?: number;
  className?: string | undefined;
}

/** A §4.0 glyph. Always decorative (`aria-hidden`): the control around it carries the name. */
export function Glyph({ name, size = 24, stroke = 1.75, className }: GlyphProps) {
  const filled = name === 'play';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      strokeWidth={stroke}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d={GLYPHS[name]} />
    </svg>
  );
}

/**
 * The alert mark (§4.0): an ink square with an on-ink "!". Errors are ink + this mark + text,
 * never red (§1 decision 7).
 */
export function AlertMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={className ? `${styles.alert} ${className}` : styles.alert}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="square"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M10 4v6M10 14v1" />
      </svg>
    </span>
  );
}

/**
 * The square loading spinner (§4.9): the 3/4 square path rotating 800ms linear. Under
 * reduced motion and Lite it is a static "…" instead. Decorative: the control carries
 * `aria-busy` and the progressive label.
 */
export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <span aria-hidden="true" className={styles.spinner}>
      <Glyph name="spin" size={size} className={styles.spin} />
      <span className={styles.dots}>…</span>
    </span>
  );
}
