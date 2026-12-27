import { useLang } from '../../i18n/index.ts';
import { t } from '../strings/shell.ts';

export interface SkipLinkProps {
  /** The main landmark's id. Default `main`. */
  target?: string;
}

/**
 * The first focusable element on every page (base.css `.skip`): hidden above the viewport
 * until focused, then "মূল অংশে যান" jumps to `<main id="main" tabindex="-1">`. A plain
 * fragment link (not routed); the click also moves focus explicitly, since Chrome 84 does not
 * always move the sequential focus point to a fragment target.
 */
export function SkipLink({ target = 'main' }: SkipLinkProps) {
  useLang();
  return (
    <a
      className="skip"
      href={`#${target}`}
      onClick={(e) => {
        const el = document.getElementById(target);
        if (!el) return;
        e.preventDefault();
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
        el.focus();
        el.scrollIntoView();
      }}
    >
      {t('skip.main')}
    </a>
  );
}
