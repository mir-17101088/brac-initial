// The mock API's stateful in-memory store (ARCHITECTURE §1 "one stateful source of demo
// behaviour"; §11 F7). Seeded from mocks/fixtures/ through manifest.json:
//
// - every fixture file is a document, loaded on first use and then kept as state, so a handler
//   that changes it (a feature's write) is seen by every later read until reset();
// - per-persona preferences (PATCH /me/prefs);
// - named collections for feature handlers (submissions, footprint, the review queue...),
//   created on first use from a seed function and dropped by reset().
//
// One db per JavaScript context: the browser worker, each Vitest file and the HTTP server each
// hold their own. Tests call reset() between cases (mocks/node.ts does it in useMockApi()).
import type { Schema } from '../../src/api/types.ts';
import { hasFixture, loadFixture, MANIFEST } from './fixtures.ts';
import { PERSONAS, type PersonaId } from './personas.ts';

export {
  entryForFile,
  entryForPath,
  hasFixture,
  MANIFEST,
  type ManifestEntry,
} from './fixtures.ts';
export {
  authorizationFor,
  isPersonaId,
  MOCK_TOKEN_PREFIX,
  PERSONA_IDS,
  PERSONAS,
  personaFromAuthorization,
  type Persona,
  type PersonaId,
} from './personas.ts';
export {
  decodeCursor,
  DEFAULT_LIMIT,
  encodeCursor,
  MAX_LIMIT,
  paginate,
  parseLimit,
  type Page,
  type PageParams,
} from './paginate.ts';

export const CHAPTER_IDS = ['district', 'brac', 'context', 'visit'] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

/** Fixture file names, laid out like the API paths (data-pipeline/fixtures). */
export const FILES = {
  adminAreas: 'admin-areas.json',
  home: 'home.json',
  searchIndex: 'search-index.json',
  geoNational: 'geo/national.json',
  core: (id: string) => `districts/${id}.json`,
  chapter: (id: string, chapter: ChapterId) => `districts/${id}/chapters/${chapter}.json`,
  offices: (id: string) => `districts/${id}/offices.json`,
  geoDistrict: (id: string) => `geo/districts/${id}.json`,
  geoUpazilas: (id: string) => `geo/districts/${id}/upazilas.json`,
  documents: (id: string) => `documents/district-${id}.json`,
  stories: (id: string) => `stories/district-${id}.json`,
  awards: (id: string) => `awards/district-${id}.json`,
  award: (awardId: string) => `awards/${awardId}.json`,
} as const;

/** The 64 district ids from the manifest's DistrictCore entries, in BBS order. */
const DISTRICT_IDS: readonly string[] = MANIFEST.filter((e) => e.schema === 'DistrictCore')
  .map((e) => e.path.replace('/districts/', ''))
  .sort();

type Prefs = Schema<'Prefs'>;
type PrefsUpdate = Schema<'PrefsUpdate'>;

export interface MockDb {
  /** Counts resets, so a handler can key its own caches on it. */
  readonly generation: number;
  /** The 64 district ids (2-digit BBS codes), sorted. */
  districtIds(): readonly string[];
  isDistrict(id: string): boolean;
  /** True when a fixture file exists for this name (FILES.*). */
  has(file: string): boolean;
  /**
   * The current state of a fixture file: loaded on first use, then the same object for every
   * later call until reset(). Null when there is no such fixture. Mutate it to change state.
   */
  doc<T = unknown>(file: string): Promise<T | null>;
  /** A copy of the persona's preferences. */
  prefs(persona: PersonaId): Prefs;
  /** Applies a (validated) update and returns the full preferences. */
  updatePrefs(persona: PersonaId, update: PrefsUpdate): Prefs;
  /** Named state for feature handlers, created by `seed` on first use, dropped by reset(). */
  collection<T>(name: string, seed: () => T): T;
  /** Back to the fixtures: drops loaded documents, preferences and collections. */
  reset(): void;
}

export function createDb(): MockDb {
  let generation = 0;
  let docs = new Map<string, Promise<unknown>>();
  let prefs = new Map<PersonaId, Prefs>();
  let collections = new Map<string, unknown>();
  const districtSet = new Set(DISTRICT_IDS);

  return {
    get generation() {
      return generation;
    },
    districtIds: () => DISTRICT_IDS,
    isDistrict: (id) => districtSet.has(id),
    has: hasFixture,
    doc<T>(file: string): Promise<T | null> {
      if (!hasFixture(file)) return Promise.resolve(null);
      let p = docs.get(file);
      if (!p) {
        p = loadFixture(file);
        docs.set(file, p);
      }
      return p as Promise<T>;
    },
    prefs(persona) {
      return { ...(prefs.get(persona) ?? PERSONAS[persona].prefs) };
    },
    updatePrefs(persona, update) {
      const next: Prefs = { ...(prefs.get(persona) ?? PERSONAS[persona].prefs) };
      if (update.lang !== undefined) next.lang = update.lang;
      if (update.theme !== undefined) next.theme = update.theme;
      if (update.data_saver !== undefined) next.data_saver = update.data_saver;
      if (update.footprint_visibility !== undefined) {
        next.footprint_visibility = update.footprint_visibility;
      }
      if (update.email_notifications !== undefined) {
        next.email_notifications = update.email_notifications;
      }
      prefs.set(persona, next);
      return { ...next };
    },
    collection<T>(name: string, seed: () => T): T {
      if (!collections.has(name)) collections.set(name, seed());
      return collections.get(name) as T;
    },
    reset() {
      generation++;
      docs = new Map();
      prefs = new Map();
      collections = new Map();
    },
  };
}

/** The db every handler shares in this JavaScript context. */
export const db: MockDb = createDb();
