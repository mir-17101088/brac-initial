import type { ComponentPropsWithRef, MouseEvent as ReactMouseEvent } from 'react';
import { cx, type FieldKey } from '../cx.ts';
import { Glyph, type GlyphName } from '../icons/index.ts';
import { AppLink } from '../TextLink/link.tsx';
import styles from './IconButton.module.css';

/**
 * - `ghost` 44: header, sheet close (hover/press fill surface-muted)
 * - `content` 52: copy, share, call alt (1.5px ink edge, hover inverts)
 * - `call` 52: the emergency call tile (ink fill)
 * - `map` 48: map overlay control (gated glass with the solid fallback; `glass={false}` for
 *   the solid back/search controls)
 */
export type IconButtonKind = 'ghost' | 'content' | 'call' | 'map';

interface OwnProps {
  /** Accessible name (Bangla), e.g. "ঠিকানা কপি করুন". Icon buttons always carry one. */
  label: string;
  icon: GlyphName;
  kind?: IconButtonKind;
  /** Box size in px when it differs from the kind's (e.g. 44 rail arrows). */
  size?: number | undefined;
  /** Glyph size in px. Default 24 (20 for the upload row's remove button). */
  iconSize?: number | undefined;
  /** A toggle (located, layer sheet open): sets `aria-pressed`; on = ink fill. */
  pressed?: boolean | undefined;
  /** Work in progress (locating): `aria-busy`, the glyph pulses (static under reduced motion). */
  busy?: boolean;
  /** `aria-disabled` (focusable, dashed edge, clicks swallowed), e.g. zoom at its limit. */
  disabled?: boolean;
  /**
   * On a chapter field: content and call tiles take the field's box/text pair, identical in
   * both themes (§4.49 EmergencyCallRow on the orange field).
   */
  field?: FieldKey | undefined;
  /** Map kind only: false = solid surface + 1.5px ink (back and search over a map). */
  glass?: boolean;
  className?: string | undefined;
}

type AsButton = OwnProps &
  Omit<ComponentPropsWithRef<'button'>, keyof OwnProps | 'children' | 'aria-label'> & {
    href?: undefined;
  };
type AsLink = OwnProps &
  Omit<ComponentPropsWithRef<'a'>, keyof OwnProps | 'children' | 'aria-label' | 'href'> & {
    href: string;
  };
export type IconButtonProps = AsButton | AsLink;

const FIELD_CLASS: Record<FieldKey, string | undefined> = {
  district: styles.fDistrict,
  brac: styles.fBrac,
  context: styles.fContext,
  visit: styles.fVisit,
  you: styles.fYou,
  deep: styles.fDeep,
};

/** Icon buttons (DESIGN-SPEC §4.9 icon table, §10.6): always labelled, glyph 24, square. */
export function IconButton(props: IconButtonProps) {
  const {
    label,
    icon,
    kind = 'ghost',
    size,
    iconSize = 24,
    pressed,
    busy = false,
    disabled = false,
    field,
    glass = true,
    className,
    ...rest
  } = props;
  const cls = cx(
    styles.ib,
    styles[kind],
    kind === 'map' && (glass ? 'glass-ctl' : styles.solid),
    field && kind !== 'map' && styles.onField,
    field && FIELD_CLASS[field],
    busy && styles.busy,
    !disabled && 'tap',
    className,
  );
  const style = size !== undefined ? { width: size, height: size } : undefined;
  const a11y = {
    'aria-label': label,
    'aria-disabled': disabled ? (true as const) : undefined,
    'aria-busy': busy ? (true as const) : undefined,
  };
  const glyph = <Glyph name={icon} size={iconSize} />;

  if (rest.href !== undefined) {
    const { href, onClick, ...anchorRest } = rest as Omit<AsLink, keyof OwnProps>;
    return (
      <AppLink
        {...anchorRest}
        {...a11y}
        href={href}
        className={cls}
        style={style}
        onClick={(e: ReactMouseEvent<HTMLAnchorElement>) => {
          if (disabled) {
            e.preventDefault();
            return;
          }
          onClick?.(e);
        }}
      >
        {glyph}
      </AppLink>
    );
  }

  const { onClick, type = 'button', ...buttonRest } = rest as Omit<AsButton, keyof OwnProps>;
  return (
    <button
      {...buttonRest}
      {...a11y}
      type={type}
      aria-pressed={pressed}
      className={cls}
      style={style}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    >
      {glyph}
    </button>
  );
}
