// Runs the whole pipeline in dependency order, or a named subset (`pnpm data:build`, or
// `node data-pipeline/run-all.ts name-fit fixtures`). Each step reads the previous steps'
// outputs from data-pipeline/out/, so running a later step alone works once those exist.
//
//   admin-master → kml-import → geo → search-index → name-fit → images → fixtures
//   → placeholders → validate
//
// BRAC's files go in data-pipeline/sources/ (docs/handoff/BRAC-INTAKE.md); this one command
// rebuilds everything from them and fails if anything breaks the API contract.
import { isMain } from './lib/cli.ts';

export const STEPS = {
  'admin-master': () => import('./admin-master/build.ts').then((m) => m.main()),
  'kml-import': () => import('./kml-import/build.ts').then((m) => m.main()),
  geo: () => import('./geo/build.ts').then((m) => m.main()),
  'search-index': () => import('./search-index/build.ts').then((m) => m.main()),
  'name-fit': () => import('./name-fit/build.ts').then((m) => m.main()),
  images: () => import('./images/build.ts').then((m) => m.main()),
  fixtures: () => import('./fixtures/build.ts').then((m) => m.main()),
  placeholders: () => import('./placeholders/build.ts').then((m) => m.main()),
  validate: () => import('./validate/build.ts').then((m) => m.main()),
} as const;

export type StepName = keyof typeof STEPS;
export const ORDER = Object.keys(STEPS) as StepName[];

export async function runAll(names: readonly string[] = ORDER): Promise<void> {
  const unknown = names.filter((n) => !(n in STEPS));
  if (unknown.length) {
    throw new Error(`Unknown step(s): ${unknown.join(', ')}. Steps: ${ORDER.join(', ')}`);
  }
  // Keep the dependency order whatever order the names were given in.
  for (const name of ORDER.filter((n) => names.includes(n))) {
    const t = performance.now();
    console.log(`\n▶ ${name}`);
    await STEPS[name]();
    console.log(`  ${name} done in ${((performance.now() - t) / 1000).toFixed(1)} s`);
  }
}

if (isMain(import.meta.url)) {
  const names = process.argv.slice(2);
  await runAll(names.length ? names : ORDER);
}
