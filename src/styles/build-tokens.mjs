// Writes src/styles/tokens.css and src/styles/tokens.ts from docs/design-spec/tokens-jatra.json.
// Run: pnpm tokens   (= node src/styles/build-tokens.mjs; Node 24 strips the TypeScript types)
// To refresh the JSON from the design lead's canonical copy first:
//   node src/styles/build-tokens.mjs --from ../docs/design-spec/tokens-jatra.json
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { renderTokensCss, renderTokensTs } from './render-tokens.ts';

const json = new URL('../../docs/design-spec/tokens-jatra.json', import.meta.url);
const from = process.argv.indexOf('--from');
if (from > 0 && process.argv[from + 1]) copyFileSync(process.argv[from + 1], json);

const tokens = JSON.parse(readFileSync(json, 'utf8'));
for (const [name, text] of [
  ['tokens.css', renderTokensCss(tokens)],
  ['tokens.ts', renderTokensTs(tokens)],
]) {
  const out = new URL(`./${name}`, import.meta.url);
  writeFileSync(out, text);
  console.log(`wrote ${out.pathname}`);
}
