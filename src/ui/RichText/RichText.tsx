import { useEffect, useState, type ComponentPropsWithoutRef } from 'react';
import { sanitizeRich } from '../../lib/sanitize/index.ts';
import { cx } from '../cx.ts';
import styles from './RichText.module.css';

export interface RichTextProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'dangerouslySetInnerHTML'
> {
  /** CMS HTML (`LRich`, already sanitised by the server; cleaned again here). */
  html: string;
  /** MEDIA_ORIGIN: the one absolute origin images may load from. */
  mediaOrigin: string;
}

type State = { for: string; html: string } | { for: string; text: string[] } | null;

const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,figcaption,div,br';

/**
 * The text of the HTML as paragraphs, parsed inert (no scripts run, no images load), for the
 * offline fallback. Script and style text never shows.
 */
function paragraphsOf(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.querySelectorAll('script,style,template,noscript').forEach((el) => el.remove());
  doc.body.querySelectorAll(BLOCKS).forEach((el) => el.after('\n'));
  return (doc.body.textContent ?? '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '');
}

/**
 * RichText (ARCHITECTURE §9): the only place CMS HTML reaches the DOM. It renders an empty
 * block (`aria-busy`) until DOMPurify (loaded on first use) has cleaned the HTML, then the
 * allowed subset in the body face: 18/1.6 paragraphs, h3 in the subheading role, h4 body
 * strong, bulleted and numbered lists, a lead-size blockquote, full-width figures with a meta
 * caption. If DOMPurify can't load (offline), the text alone shows as paragraphs, escaped by React.
 */
export function RichText({ html, mediaOrigin, className, ...rest }: RichTextProps) {
  const key = `${mediaOrigin}\n${html}`;
  const [state, setState] = useState<State>(null);

  useEffect(() => {
    let live = true;
    sanitizeRich(html, { mediaOrigin }).then(
      (clean) => {
        if (live) setState({ for: key, html: clean });
      },
      () => {
        if (live) setState({ for: key, text: paragraphsOf(html) });
      },
    );
    return () => {
      live = false;
    };
  }, [key, html, mediaOrigin]);

  const ready = state !== null && state.for === key ? state : null;
  const cls = cx(styles.rich, className);
  if (ready && 'text' in ready) {
    return (
      <div {...rest} className={cls}>
        {ready.text.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
    );
  }
  return (
    <div
      {...rest}
      className={cls}
      aria-busy={ready ? undefined : true}
      dangerouslySetInnerHTML={{ __html: ready ? ready.html : '' }}
    />
  );
}
