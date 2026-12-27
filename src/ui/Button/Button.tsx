import type { ComponentPropsWithRef, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx, type FieldKey } from '../cx.ts';
import { Glyph, Spinner, type GlyphName } from '../icons/index.ts';
import { t } from '../strings/primitives.ts';
import { AppLink } from '../TextLink/link.tsx';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary';

interface OwnProps {
  /** Primary = ink fill; secondary = 1.5px ink edge, hover inverts (§4.9). */
  variant?: ButtonVariant;
  /** `header` = the 44px desktop header action (secondary, `padding 0 16px`). */
  size?: 'default' | 'header';
  /**
   * Trailing glyph, 20px: `arrow-r` for navigation, `ext` for external (the default when
   * `external`), none for submit-only. It nudges on desktop hover.
   */
  icon?: GlyphName | undefined;
  /** Full width: label left, glyph right. */
  full?: boolean;
  /**
   * The chapter field (or the deep band) the button sits on: primary becomes white/black on
   * teal, magenta, purple and the deep band, black/white on orange and cyan, in both themes
   * (§4.9 "primary on dark", Decision 10).
   */
  field?: FieldKey | undefined;
  /** `aria-busy` + `aria-disabled`, the label becomes `loadingLabel`, the glyph a spinner. */
  loading?: boolean;
  /** Progressive label while loading. Default "পাঠানো হচ্ছে…". */
  loadingLabel?: string | undefined;
  /**
   * Unavailable: `aria-disabled` (stays focusable so a reason can be read), dashed edge, no
   * hover or press, clicks are swallowed. Put the reason in a meta line linked with
   * `aria-describedby`.
   */
  disabled?: boolean;
  children: ReactNode;
  className?: string | undefined;
}

type AsButton = OwnProps &
  Omit<ComponentPropsWithRef<'button'>, keyof OwnProps> & { href?: undefined; external?: never };
type AsLink = OwnProps &
  Omit<ComponentPropsWithRef<'a'>, keyof OwnProps | 'href'> & {
    /** Renders a link: in-app through the LinkProvider, or a new-tab anchor when `external`. */
    href: string;
    external?: boolean;
  };
export type ButtonProps = AsButton | AsLink;

const FIELD_CLASS: Record<FieldKey, string | undefined> = {
  district: styles.fDistrict,
  brac: styles.fBrac,
  context: styles.fContext,
  visit: styles.fVisit,
  you: styles.fYou,
  deep: styles.fDeep,
};

/** The class list a Button gets; exported for the rare control that must look like one. */
export function buttonClassName(
  o: Pick<OwnProps, 'variant' | 'size' | 'full' | 'field' | 'className'> & { inert?: boolean },
): string {
  return cx(
    styles.btn,
    o.variant === 'secondary' ? styles.secondary : styles.primary,
    o.size === 'header' && styles.header,
    o.full && styles.full,
    o.field && styles.onField,
    o.field && FIELD_CLASS[o.field],
    !o.inert && 'tap',
    o.className,
  );
}

/** Primary and secondary buttons (DESIGN-SPEC §4.9, §10.6): a `<button>` or, with `href`, a link. */
export function Button(props: ButtonProps) {
  useLang();
  const {
    variant = 'primary',
    size = 'default',
    icon,
    full = false,
    field,
    loading = false,
    loadingLabel,
    disabled = false,
    children,
    className,
    ...rest
  } = props;
  const blocked = disabled || loading;
  const glyph = loading
    ? undefined
    : (icon ?? (props.href !== undefined && props.external ? 'ext' : undefined));
  const cls = buttonClassName({ variant, size, full, field, className, inert: blocked });

  const inner = (
    <>
      <span className={styles.label}>
        {loading ? (loadingLabel ?? t('button.loading')) : children}
      </span>
      {props.href !== undefined && props.external ? (
        <span className="vh">{t('link.newTab')}</span>
      ) : null}
      {loading ? (
        <Spinner />
      ) : glyph ? (
        <Glyph name={glyph} size={20} className={cx(styles.glyph, glyph === 'ext' && styles.ext)} />
      ) : null}
    </>
  );

  const a11y = {
    'aria-disabled': blocked ? (true as const) : undefined,
    'aria-busy': loading ? (true as const) : undefined,
  };

  if (rest.href !== undefined) {
    const { href, external, onClick, ...anchorRest } = rest as Omit<AsLink, keyof OwnProps>;
    const click = (e: ReactMouseEvent<HTMLAnchorElement>) => {
      if (blocked) {
        e.preventDefault();
        return;
      }
      onClick?.(e);
    };
    if (external) {
      return (
        <a
          {...anchorRest}
          {...a11y}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cls}
          onClick={click}
        >
          {inner}
        </a>
      );
    }
    return (
      <AppLink {...anchorRest} {...a11y} href={href} className={cls} onClick={click}>
        {inner}
      </AppLink>
    );
  }

  const { onClick, type = 'button', ...buttonRest } = rest as Omit<AsButton, keyof OwnProps>;
  return (
    <button
      {...buttonRest}
      {...a11y}
      type={type}
      className={cls}
      onClick={(e) => {
        if (blocked) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    >
      {inner}
    </button>
  );
}
