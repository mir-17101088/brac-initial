// Bundle budgets from ARCHITECTURE §6, measured gzipped on the production build.
// Run `pnpm build` first. "Initial" = every JS/CSS file index.html loads or preloads.
// F9 adds the first route chunk to the initial set when the router lands.
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const DIST = 'dist';
if (!existsSync(`${DIST}/index.html`)) {
  throw new Error('size-limit: dist/index.html not found. Run `pnpm build` first.');
}

const html = readFileSync(`${DIST}/index.html`, 'utf8');
const referenced = [...html.matchAll(/(?:src|href)="\/?(assets\/[^"]+\.(?:js|css))"/g)].map(
  (m) => `${DIST}/${m[1]}`,
);
const initialJs = referenced.filter((f) => f.endsWith('.js'));
const initialCss = referenced.filter((f) => f.endsWith('.css'));

// Every other JS chunk is lazy and is checked on its own.
// Fonts (DESIGN-SPEC §10.4, Decisions 6-8): every @font-face file against its budget_kb in
// tokens-jatra.json, measured as shipped (woff2 is already Brotli-compressed: no gzip).
const fontFaces = JSON.parse(readFileSync('docs/design-spec/tokens-jatra.json', 'utf8')).type
  .font_face.faces;

const lazyJs = readdirSync(`${DIST}/assets`)
  .filter((f) => f.endsWith('.js'))
  .map((f) => `${DIST}/assets/${f}`)
  .filter((f) => !initialJs.includes(f));

export default [
  { name: 'Initial JS (shell + first route)', path: initialJs, limit: '120 KB', gzip: true },
  ...(initialCss.length
    ? [{ name: 'Initial CSS', path: initialCss, limit: '20 KB', gzip: true }]
    : []),
  ...fontFaces.map((f) => ({
    name: `Font ${f.file.replace('/fonts/', '')}${f.preload ? ' (preloaded)' : ''}`,
    path: `${DIST}${f.file}`,
    limit: `${f.budget_kb * 1024} B`, // budget_kb is KiB (as subset.ts and the docs count)
    gzip: false,
    brotli: false,
  })),
  ...lazyJs.map((f) => ({
    name: `Lazy chunk ${f.replace(`${DIST}/assets/`, '')}`,
    path: f,
    // Chapter chunks (district chapters 2–5) have the tighter budget.
    limit: /chapter/i.test(f) ? '25 KB' : '40 KB',
    gzip: true,
  })),
];
