// Fixture access for the mock db. manifest.json (written by the data pipeline) maps every API
// path to its file under mocks/fixtures/ and its contract schema. Files load lazily through
// import.meta.glob, so the browser worker only fetches what the app asks for; every mock entry
// point runs under Vite (the dev server, Vitest, or mocks/serve.mjs through Vite's SSR loader).
import manifest from '../fixtures/manifest.json';

export interface ManifestEntry {
  /** API path relative to /api/v1, with a query for list fixtures (`/stories?district_id=82`). */
  path: string;
  /** Relative to mocks/fixtures/, e.g. `districts/82/chapters/brac.json`. */
  file: string;
  /** Contract schema name (components.schemas). */
  schema: string;
}

export const MANIFEST: readonly ManifestEntry[] = manifest.fixtures;

const loaders = import.meta.glob<unknown>('../fixtures/**/*.json', { import: 'default' });
const PREFIX = '../fixtures/';

const byFile = new Map(MANIFEST.map((e) => [e.file, e]));
const byPath = new Map(MANIFEST.map((e) => [e.path, e]));

/** The manifest entry for a fixture file, or undefined. */
export function entryForFile(file: string): ManifestEntry | undefined {
  return byFile.get(file);
}

/** The manifest entry serving an API path (`/districts/82`), or undefined. */
export function entryForPath(path: string): ManifestEntry | undefined {
  return byPath.get(path);
}

/** True when the manifest lists the file and it exists on disk. */
export function hasFixture(file: string): boolean {
  return byFile.has(file) && Object.prototype.hasOwnProperty.call(loaders, PREFIX + file);
}

/**
 * A fresh deep copy of a fixture file (JSON modules are shared, so the db never mutates the
 * module itself). Rejects for a file the manifest does not list.
 */
export function loadFixture(file: string): Promise<unknown> {
  const load = hasFixture(file) ? loaders[PREFIX + file] : undefined;
  if (!load) return Promise.reject(new Error(`mock db: no fixture ${file}`));
  return load().then((v) => JSON.parse(JSON.stringify(v)) as unknown);
}
