// Rich-text sanitiser for ui/RichText (ARCHITECTURE §9 "Rich text from the CMS").
// DOMPurify 3 loads on first use only (blog, biography), never in the entry chunk.
import type { Config, DOMPurify } from 'dompurify';

export interface SanitizeOptions {
  /**
   * The only origin `img` may load from (MEDIA_ORIGIN, e.g. "https://media.example.org").
   * A relative src resolves against the page first, so the mock server's same-origin paths
   * pass when this is the page origin.
   */
  mediaOrigin: string;
}

/** The allowed subset (API `LRich`): everything else is unwrapped or, for scripts, dropped. */
export const RICH_TAGS = [
  'p',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'blockquote',
  'figure',
  'figcaption',
  'img',
  'a',
] as const;

export const RICH_ATTRS = ['href', 'src', 'alt', 'width', 'height'] as const;

const CONFIG: Config = {
  ALLOWED_TAGS: [...RICH_TAGS],
  ALLOWED_ATTR: [...RICH_ATTRS],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
  ALLOW_UNKNOWN_PROTOCOLS: false,
  ALLOW_SELF_CLOSE_IN_ATTR: false,
  SAFE_FOR_TEMPLATES: false,
  WHOLE_DOCUMENT: false,
};

const LINK_PROTOCOLS = new Set(['https:', 'mailto:', 'tel:']);
const DIGITS = /^\d{1,5}$/;

/** Pages and media are compared by origin; anything unparsable is no origin at all. */
function originOf(url: string, base?: string): URL | null {
  try {
    return new URL(url, base);
  } catch {
    return null;
  }
}

interface Pass {
  media: string | null;
  page: string;
  dropImg: Set<Element>;
  unwrapA: Set<Element>;
}

let pass: Pass | null = null;
let purifier: Promise<DOMPurify> | null = null;

function onAttributes(node: Element): void {
  const p = pass;
  if (!p) return;
  if (node.tagName === 'A') {
    const href = node.getAttribute('href');
    // Absolute only: https, mailto or tel. Relative, fragment and every other scheme go.
    const url = href === null ? null : originOf(href.trim());
    if (!url || !LINK_PROTOCOLS.has(url.protocol)) {
      node.removeAttribute('href');
      p.unwrapA.add(node);
      return;
    }
    node.setAttribute('href', url.href);
    if (url.protocol === 'https:' && url.origin !== p.page) {
      node.setAttribute('rel', 'noopener noreferrer');
    }
    return;
  }
  if (node.tagName === 'IMG') {
    const src = node.getAttribute('src');
    const url = src === null ? null : originOf(src.trim(), p.page);
    if (!url || p.media === null || url.origin !== p.media) {
      p.dropImg.add(node);
      return;
    }
    node.setAttribute('src', url.href);
    for (const dim of ['width', 'height']) {
      const v = node.getAttribute(dim);
      if (v !== null && !DIGITS.test(v.trim())) node.removeAttribute(dim);
    }
    if (!node.hasAttribute('alt')) node.setAttribute('alt', '');
    node.setAttribute('loading', 'lazy');
    node.setAttribute('decoding', 'async');
  }
}

function load(): Promise<DOMPurify> {
  if (purifier) return purifier;
  const loading = import('dompurify').then(({ default: base }) => {
    // A private instance: its hooks never touch another caller's DOMPurify.
    const purify = base(window);
    purify.addHook('afterSanitizeAttributes', onAttributes);
    return purify;
  });
  purifier = loading;
  // A failed chunk load (offline) may succeed on the next render.
  loading.catch(() => {
    if (purifier === loading) purifier = null;
  });
  return loading;
}

/**
 * Cleans CMS HTML down to the allowed subset (`p h3 h4 ul ol li strong em blockquote figure
 * figcaption img a`; attributes `href src alt width height`). Links keep only absolute
 * `https:`, `mailto:` and `tel:` hrefs (anything else is unwrapped to its text); external
 * https links get `rel="noopener noreferrer"`. Images stay only from `mediaOrigin` and get
 * `loading="lazy" decoding="async"` (and `alt=""` when the CMS sent none). Scripts, styles,
 * iframes, forms, event handlers and `style` attributes are removed.
 */
export async function sanitizeRich(
  html: string,
  { mediaOrigin }: SanitizeOptions,
): Promise<string> {
  const purify = await load();
  const page = window.location.origin;
  // Absolute only: a relative or empty media origin means no image may load.
  const media = originOf(mediaOrigin.trim());
  // Synchronous from here: the hook reads `pass` only during this one sanitize call.
  pass = {
    media: media && media.origin !== 'null' ? media.origin : null,
    page,
    dropImg: new Set(),
    unwrapA: new Set(),
  };
  try {
    // RETURN_DOM gives the sanitised <body> of DOMPurify's inert document.
    const body = purify.sanitize(html, { ...CONFIG, RETURN_DOM: true }) as HTMLElement;
    const doc = body.ownerDocument;
    for (const img of pass.dropImg) img.remove();
    for (const a of pass.unwrapA) a.replaceWith(...Array.from(a.childNodes));
    // An image-only figure that lost its image keeps its caption text as a paragraph.
    for (const fig of Array.from(body.querySelectorAll('figure'))) {
      if (!fig.querySelector('img')) {
        const text = fig.textContent?.trim() ?? '';
        if (text === '') fig.remove();
        else {
          const p = doc.createElement('p');
          p.textContent = text;
          fig.replaceWith(p);
        }
      }
    }
    return body.innerHTML;
  } finally {
    pass = null;
  }
}
