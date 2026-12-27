// Step 9 (last): checks everything the pipeline produced against the API contract, so one
// `pnpm data:build` after BRAC's files go in either succeeds or says exactly what broke.
//
//   node data-pipeline/validate/build.ts      (pnpm data:validate; part of pnpm data:build)
//
// - every fixture in mocks/fixtures/manifest.json against its schema (and no strays on disk);
// - every served pipeline output: the national map, all district and upazila map files (when
//   built), the search index;
// - every photo in out/media.json as a contract Image;
// - placeholders.json and mocks/demo-pending.json are what the placeholders step makes now,
//   and every pointer in them resolves.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { bundleSpec, makeValidator } from '../../tests/contract/spec.ts';
import { readMedia } from '../images/build.ts';
import { isMain } from '../lib/cli.ts';
import { readJson } from '../lib/io.ts';
import { FIXTURES_DIR, OUT } from '../lib/paths.ts';
import {
  buildRegistry,
  DEMO_PENDING_FILE,
  demoPending,
  matchPattern,
  readFixture,
  readManifest,
  REGISTRY_FILE,
  type DemoPending,
  type Registry,
  resolvePointer,
} from '../placeholders/build.ts';

const stable = (v: unknown) => JSON.stringify(v);

export function validateAll(): { checked: number; errors: string[] } {
  const validate = makeValidator(bundleSpec());
  const errors: string[] = [];
  let checked = 0;
  const check = (schema: string, data: unknown, what: string) => {
    checked++;
    const err = validate({ $ref: `#/components/schemas/${schema}` }, data);
    if (err) errors.push(`${what} (${schema}):\n${err}`);
  };

  // Fixtures, and nothing on disk that the manifest does not list.
  const manifest = readManifest();
  const listed = new Set(manifest.fixtures.map((f) => f.file));
  for (const f of manifest.fixtures)
    check(f.schema, readFixture(f.file), `mocks/fixtures/${f.file}`);
  const onDisk = (dir: string): string[] =>
    readdirSync(path.join(FIXTURES_DIR, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? onDisk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
  for (const f of onDisk('').map((x) => x.split(path.sep).join('/'))) {
    if (f !== 'README.md' && f !== 'manifest.json' && !listed.has(f))
      errors.push(`mocks/fixtures/${f} is not in manifest.json`);
  }

  // Served pipeline outputs (CR-2).
  check('GeoNational', readJson(path.join(OUT.geoDir, 'national.json')), 'out/geo/national.json');
  check('SearchIndex', readJson(OUT.searchIndex), 'out/search-index.json');
  const districtsDir = path.join(OUT.geoDir, 'districts');
  if (existsSync(districtsDir)) {
    for (const f of readdirSync(districtsDir).filter((x) => x.endsWith('.json'))) {
      check('GeoDistrict', readJson(path.join(districtsDir, f)), `out/geo/districts/${f}`);
      const up = path.join(OUT.geoDir, 'upazila', f);
      if (existsSync(up)) check('GeoUpazilaDetail', readJson(up), `out/geo/upazila/${f}`);
      else errors.push(`out/geo/upazila/${f} is missing`);
    }
  }

  // Media.
  const media = readMedia();
  for (const [id, img] of Object.entries(media.images)) check('Image', img, `out/media.json ${id}`);

  // The registry and the demo header are current, and every pointer in them resolves.
  const read = (() => {
    const cache = new Map<string, unknown>();
    return (f: string) => {
      if (!cache.has(f)) cache.set(f, readFixture(f));
      return cache.get(f);
    };
  })();
  const fresh = buildRegistry(manifest, read, media);
  const committed = existsSync(REGISTRY_FILE) ? readJson<Registry>(REGISTRY_FILE) : null;
  if (stable(committed) !== stable(fresh))
    errors.push('data-pipeline/placeholders.json is stale: run pnpm data:placeholders');
  const header = existsSync(DEMO_PENDING_FILE) ? readJson<DemoPending>(DEMO_PENDING_FILE) : null;
  if (stable(header) !== stable(demoPending(fresh)))
    errors.push('mocks/demo-pending.json is stale: run pnpm data:placeholders');
  for (const e of fresh.entries) {
    const doc = read(e.file);
    const hits = e.pointer.includes('*')
      ? matchPattern(doc, e.pointer).length
      : Number(resolvePointer(doc, e.pointer) !== undefined);
    if (!hits) errors.push(`placeholders.json: ${e.file} ${e.pointer} does not resolve`);
  }
  return { checked, errors };
}

export function main(): void {
  const { checked, errors } = validateAll();
  if (errors.length)
    throw new Error(`validate: ${errors.length} problem(s)\n${errors.join('\n\n')}`);
  console.log(
    `validate: ${checked} files and media against the contract, registry current; all good`,
  );
}

if (isMain(import.meta.url)) main();
