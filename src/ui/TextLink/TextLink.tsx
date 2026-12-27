import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useLang } from '../../i18n/index.ts';
import { cx } from '../cx.ts';
import { Glyph } from '../icons/index.ts';
import { t } from '../strings/primitives.ts';
import { AppLink } from './link.tsx';
import styles from './TextLink.module.css';

/** `arrow` (internal list, "see all"), `ext` (external), `back` (leading, "আগের ধাপ"), `none`. */
export type TextLinkIcon = 'arrow' | 'ext' | 'back' | 'none';

interface LookProps {
  /** Default: `ext` when external, `none` when inline or small, else `arrow`. */
  icon?: TextLinkIcon | undefined;
  /** Small variant (`ভুল জানান`, breadcrumb): 14/1.5/500 link-muted. */
  small?: boolean;
  /**
   * On a chapter field, the deep band or sand: takes the surrounding text colour (white on
   * teal, black on orange, …) instead of `--color-link`.
   */
  tone?: 'default' | 'inherit';
  children: ReactNode;
  className?: string | undefined;
}

export interface TextLinkProps
  extends LookProps, Omit<ComponentPropsWithRef<'a'>, keyof LookProps | 'href'> {
  href: string;
  /** New tab, `rel="noopener noreferrer"`, G:ext and the "(নতুন সাইটে খুলবে)" hint. */
  external?: boolean;
  /**
   * In running text: inherits the text size and wraps like text; the 44px hit height comes
   * from vertical padding that doesn't grow the line. No glyph by default.
   */
  inline?: boolean;
}

function resolveIcon(o: { icon?: TextLinkIcon | undefined; external?: boolean; quiet: boolean }) {
  if (o.icon) return o.icon;
  if (o.external) return 'ext';
  return o.quiet ? 'none' : 'arrow';
}

function content(icon: TextLinkIcon, children: ReactNode, newTab: string | null) {
  return (
    <>
      {icon === 'back' ? <Glyph name="back" size={16} /> : null}
      <span className={styles.text}>{children}</span>
      {newTab ? <span className="vh">{newTab}</span> : null}
      {icon === 'arrow' ? <Glyph name="arrow-r" size={20} className={styles.glyph} /> : null}
      {icon === 'ext' ? <Glyph name="ext" size={18} className={styles.ext} /> : null}
    </>
  );
}

/** TextLink (DESIGN-SPEC §4.10, §10.6): underlined, 44px tall, glyph nudges on hover. */
export function TextLink({
  href,
  external = false,
  inline = false,
  small = false,
  tone = 'default',
  icon,
  children,
  className,
  ...rest
}: TextLinkProps) {
  useLang();
  const ic = resolveIcon({ icon, external, quiet: inline || small });
  const cls = cx(
    styles.link,
    small && styles.small,
    inline ? styles.inline : 'tap',
    tone === 'inherit' && styles.inherit,
    className,
  );
  const inner = content(ic, children, external ? t('link.newTab') : null);
  if (external) {
    return (
      <a {...rest} href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <AppLink {...rest} href={href} className={cls}>
      {inner}
    </AppLink>
  );
}

export interface TextButtonProps
  extends LookProps, Omit<ComponentPropsWithRef<'button'>, keyof LookProps> {
  /** `aria-disabled`: focusable, muted, clicks swallowed. */
  disabled?: boolean;
}

/**
 * A button that looks like a TextLink: the upload row's "আবার চেষ্টা করুন", the toast action,
 * "মুছে ফেলুন" in recent searches. Use it for actions; TextLink is for navigation.
 */
export function TextButton({
  small = false,
  tone = 'default',
  icon = 'none',
  disabled = false,
  children,
  className,
  type = 'button',
  onClick,
  ...rest
}: TextButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-disabled={disabled ? true : undefined}
      className={cx(
        styles.link,
        small && styles.small,
        tone === 'inherit' && styles.inherit,
        !disabled && 'tap',
        className,
      )}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    >
      {content(icon, children, null)}
    </button>
  );
}
