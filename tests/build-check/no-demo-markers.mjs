#!/usr/bin/env node
// Production-build check, run by `pnpm build` after `vite build`: the demo-only pending
// markers (src/api/pending.ts, API-CONTRACT §11 CR-5) must be compiled out of every JS file
// in dist/. SHOW_PENDING is the constant false unless VITE_SHOW_PENDING=1, so the header
// name and the marker class names should not survive minification.
//
// A demo build (VITE_SHOW_PENDING=1 in the environment) keeps them on purpose; the check is
// skipped then. Setting the variable in .env.production instead fails the build, as it should.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
// A build with the in-browser mock API (VITE_API_MODE=mock) carries the mock server, which
// sends the header by design (mocks/demo-pending.ts); the client's marker code is still checked.
const FORBIDDEN = [
  ...(process.env.VITE_API_MODE === 'mock' ? [] : ['X-Demo-Pending']),
  'show-pending',
  'data-pending',
  // The /__catalogue page (src/ui/catalogue), gated like the markers: dev and demo only.
  'bd-catalogue',
];

if (process.env.VITE_SHOW_PENDING === '1') {
  console.log('no-demo-markers: demo build (VITE_SHOW_PENDING=1), check skipped');
  process.exit(0);
}
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('no-demo-markers: dist/index.html not found. Run `vite build` first.');
  process.exit(1);
}

/** Every .js file under dist/, recursively (assets, the service worker, anything else). */
function jsFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return jsFiles(p);
    return e.name.endsWith('.js') ? [p] : [];
  });
}

const files = [...jsFiles(DIST), join(DIST, 'index.html')];
const leaks = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const s of FORBIDDEN) if (text.includes(s)) leaks.push(`${file}: "${s}"`);
}
if (leaks.length) {
  console.error(
    `no-demo-markers: demo-only pending-marker code reached the production build:\n  ${leaks.join('\n  ')}\n` +
      'Keep every use behind `if (SHOW_PENDING)` (src/api/pending.ts).',
  );
  process.exit(1);
}
console.log(`no-demo-markers: ${files.length} files clean`);
