DOMPurify wrapper for ui/RichText. Owner: F8b-a.

`sanitizeRich(html, { mediaOrigin }): Promise<string>` loads DOMPurify 3 on first use (its own
chunk) and keeps only the `LRich` subset: `p h3 h4 ul ol li strong em blockquote figure
figcaption img a` with `href src alt width height`. Links: absolute `https:`/`mailto:`/`tel:`
only (others are unwrapped to text), external https gets `rel="noopener noreferrer"`. Images:
only from the absolute `mediaOrigin` (relative srcs resolve against the page first), get
`loading="lazy" decoding="async"` and `alt=""` if missing; a figure that loses its image keeps
its caption as a `<p>`. Hostile-input tests: `sanitize.test.ts`.
