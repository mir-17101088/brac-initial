import type { ComponentPropsWithRef } from 'react';
import { useLang } from '../../i18n/index.ts';
import { Chip, type ChipProps } from '../Chip/index.ts';
import { cx } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import { t } from '../strings/primitives.ts';
import chipStyles from '../Chip/Chip.module.css';
import styles from './LayerChip.module.css';

/** Office types (API `Office.type`). */
export type OfficeType =
  'branch' | 'csp' | 'area' | 'region' | 'blc' | 'bcdm' | 'aarong' | 'aaf' | 'brac_healthcare';

const PIN_CLASS: Record<OfficeType, string | undefined> = {
  branch: styles.branch,
  // §4.26 draws no CSP shape: it shows as a branch until the design lead adds one.
  csp: styles.branch,
  area: styles.area,
  region: styles.region,
  blc: styles.blc,
  bcdm: styles.bcdm,
  aarong: styles.aarong,
  aaf: styles.aaf,
  brac_healthcare: styles.health,
};

/**
 * The office-type shape at legend size (DESIGN-SPEC §4.26 with the §10.6 deltas): squares and
 * square-derived marks in magenta / ink / surface, so the neutrals swap with the theme.
 * Decorative; the label names the type. F8b's map pins draw the same shapes in SVG.
 */
export function PinGlyph({ type, className }: { type: OfficeType; className?: string }) {
  return <span aria-hidden="true" className={cx(styles.pin, PIN_CLASS[type], className)} />;
}

export interface LayerChipProps extends Omit<ChipProps, 'glyph' | 'select'> {
  type: OfficeType;
}

/**
 * LayerChip (§4.12): a multi-select FilterChip with the office type's pin shape in front.
 * Selected = ink fill; the magenta glyph keeps its colour (4.94 light, 4.25 dark, non-text ≥ 3)
 * and ink glyphs get a 1px on-ink edge so they don't vanish into the fill.
 */
export function LayerChip({ type, className, ...rest }: LayerChipProps) {
  return (
    <Chip {...rest} className={cx(styles.layer, className)} glyph={<PinGlyph type={type} />} />
  );
}

export type LayersButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children' | 'type'>;

/**
 * The last item of the layer row (§4.12): a map-overlay-style 40px button, G:layers + "স্তর",
 * opening the layers sheet (`aria-haspopup="dialog"`, accessible name "মানচিত্রের স্তর").
 */
export function LayersButton({ className, ...rest }: LayersButtonProps) {
  useLang();
  return (
    <button
      {...rest}
      type="button"
      aria-haspopup="dialog"
      aria-label={t('layers.buttonLabel')}
      className={cx(chipStyles.chip, styles.layers, 'hit', 'tap', className)}
    >
      <Glyph name="layers" size={20} />
      {t('layers.button')}
    </button>
  );
}
