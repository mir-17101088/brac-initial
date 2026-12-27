// Step 8: the placeholder registry. Every value in the committed fixtures that BRAC still has
// to supply or confirm, in one machine-readable file (data-pipeline/placeholders.json), plus
// the per-response pointers the mock server sends as X-Demo-Pending (mocks/demo-pending.json;
// API-CONTRACT §11 CR-5).
//
//   node data-pipeline/placeholders/build.ts      (pnpm data:placeholders; part of data:build)
//   pnpm data:pending                             (prints it: placeholders/report.ts)
//
// Built only from what is committed (mocks/fixtures/ with manifest.json, and out/media.json),
// so it runs on CI and its test fails when the registry is stale. Kinds:
//   translation       an LText with no English, or a name with no Bangla (CR-1)
//   photo             an image slot with no photo, or a photo that still lacks alt, credit or
//                     consent; expected_file is the name that fills it
//   pdf               a report the CSV names but BRAC has not sent; expected_file as for photos
//   url               a link the CSV asks for without giving it
//   derived           a value the pipeline read from CSV prose; BRAC confirms the reading
//   district-content  a district BRAC has not sent content for yet ("content coming", CR-5)
//   optional          a field the contract allows null that BRAC may add (the UI hides it)
// translation and optional entries are grouped: `*` in the pointer stands for every index,
// and `count` says how many values the entry covers.
import path from 'node:path';
import { slotOf, SLOTS, type MediaFile, readMedia } from '../images/build.ts';
import { isMain } from '../lib/cli.ts';
import { readJson, writeJson } from '../lib/io.ts';
import { FIXTURES_DIR, PIPELINE_DIR, ROOT } from '../lib/paths.ts';

export const KINDS = [
  'district-content',
  'photo',
  'pdf',
  'url',
  'derived',
  'translation',
  'optional',
] as const;
export type PendingKind = (typeof KINDS)[number];
/** Kinds the mock server marks in X-Demo-Pending. The client derives translations from
 * `en: null` itself, and optional nulls render nothing, so neither is sent. */
export const HEADER_KINDS: readonly PendingKind[] = [
  'district-content',
  'photo',
  'pdf',
  'url',
  'derived',
];

export interface PendingEntry {
  /** The API path the value is served at (mocks/fixtures/manifest.json). */
  path: string;
  /** The fixture file under mocks/fixtures/. */
  file: string;
  /** RFC 6901 pointer into the file. In grouped entries `*` stands for every array index. */
  pointer: string;
  /** The contract field: Schema.path.with[].indexes. */
  field: string;
  /** The value now (null, the mock value, or for grouped entries the first one). */
  value: unknown;
  kind: PendingKind;
  /** What BRAC must supply or confirm. */
  supply: string;
  /** Photos and PDFs: the file that fills the slot, under data-pipeline/sources/. */
  expected_file: string | null;
  /** How many values the entry covers (1 unless grouped). */
  count: number;
}

export interface Registry {
  v: 1;
  generated_by: string;
  summary: Record<PendingKind, { entries: number; values: number }>;
  entries: PendingEntry[];
}

export interface DemoPending {
  v: 1;
  header: 'X-Demo-Pending';
  /** Fixture file → header value: comma-separated `kind:pointer` items. */
  files: Record<string, string>;
}

export interface Manifest {
  fixtures: { path: string; file: string; schema: string }[];
  placeholders: { file: string; pointer: string; value: unknown; why: string }[];
  derived: { section: number; field: string; value: unknown; how: string }[];
}

export const REGISTRY_FILE = path.join(PIPELINE_DIR, 'placeholders.json');
export const DEMO_PENDING_FILE = path.join(ROOT, 'mocks', 'demo-pending.json');

// ---- JSON pointers --------------------------------------------------------------------------

/** Code-unit order: the same on every machine (no locale data involved). */
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const esc = (k: string) => k.replace(/~/g, '~0').replace(/\//g, '~1');
const unesc = (k: string) => k.replace(/~1/g, '/').replace(/~0/g, '~');
export const pointerOf = (keys: readonly (string | number)[]) =>
  keys.map((k) => `/${esc(String(k))}`).join('');

/** The value at a pointer, or undefined when it does not resolve. */
export function resolvePointer(doc: unknown, pointer: string): unknown {
  if (pointer === '') return doc;
  let node: unknown = doc;
  for (const raw of pointer.split('/').slice(1)) {
    const key = unesc(raw);
    if (Array.isArray(node)) node = /^\d+$/.test(key) ? node[Number(key)] : undefined;
    else if (node && typeof node === 'object') {
      node = Object.prototype.hasOwnProperty.call(node, key)
        ? (node as Record<string, unknown>)[key]
        : undefined;
    } else return undefined;
    if (node === undefined) return undefined;
  }
  return node;
}

/** Every value a pattern pointer (`*` = any index) matches, with its concrete pointer. */
export function matchPattern(doc: unknown, pattern: string): { pointer: string; value: unknown }[] {
  let found = [{ pointer: '', value: doc }];
  for (const raw of pattern.split('/').slice(1)) {
    const next: typeof found = [];
    for (const f of found) {
      if (raw === '*') {
        if (Array.isArray(f.value))
          f.value.forEach((v, i) => next.push({ pointer: `${f.pointer}/${i}`, value: v }));
      } else {
        const v = resolvePointer(f.value, `/${raw}`);
        if (v !== undefined) next.push({ pointer: `${f.pointer}/${raw}`, value: v });
      }
    }
    found = next;
  }
  return found;
}

const patternOf = (keys: readonly (string | number)[]) =>
  keys.map((k) => (typeof k === 'number' ? '/*' : `/${esc(k)}`)).join('');
const fieldOf = (schema: string, keys: readonly (string | number)[]) =>
  schema + keys.map((k) => (typeof k === 'number' ? '[]' : `.${k}`)).join('');

// ---- What BRAC supplies, by field ---------------------------------------------------------

/** Nullable fields BRAC may fill (the UI hides them while null), by key. */
const OPTIONAL: Record<string, string> = {
  major_crops: 'major crops (CSV row 2 asks for them)',
  participants: 'participants per programme',
  areas_covered: 'the upazilas each programme covers',
  quote: "the award winner's quote (separate from the biography)",
  bio_short: 'the award winner\'s short biography (CSV row 6 "(শর্ট স্টোরি)")',
  bio_full: "the award winner's full biography",
  months: 'the months each hazard strikes (risk calendar)',
  affected_upazila_ids: 'the upazilas each hazard affects',
  location: 'map locations (latitude, longitude)',
  url: 'website links',
  lead_agency: 'the government lead agency of each initiative (CSV row 9)',
  doc_link: 'a document link for each initiative',
  work_areas: "each NGO's work areas (CSV row 10)",
  focus_upazila_ids: "each NGO's focus upazilas (CSV row 10)",
  journey_hours: 'journey times (CSV row 11 asks for them)',
  policy_note: 'the accommodation policy note ("if policy allows", CSV row 11)',
  phone: 'phone numbers',
  recipe_url: 'recipe links (CSV row 12 "খাদ্য ও রেসিপি")',
  expansion: 'what the programme acronyms stand for (BCUP, SCDP, NCDP, IDP)',
  featured_district: 'which district home features (moderator pick or rotation, D-open)',
  featured_award: 'which award winner home features',
};
/** Empty lists that mean "not supplied yet" rather than "none". */
const OPTIONAL_EMPTY: Record<string, string> = {
  facts: 'structured fact cards for the district (CSV row 2 is prose only)',
  latest_stories: 'stories for home (CSV row 14)',
};

/** The slot id a null photo field would be filled by (images/build.ts SLOTS), or null. */
function photoSlotId(key: string, parent: Record<string, unknown>): string | null {
  if (key === 'hero_image') return `hero_${String(parent.id)}`;
  if (key !== 'image' && key !== 'photo') return null;
  for (const idKey of ['programme_id', 'institution_id', 'place_id', 'food_id', 'id']) {
    const id = parent[idKey];
    if (typeof id === 'string' && slotOf(id)) return id;
  }
  return null;
}

function translationSupply(file: string, keys: readonly (string | number)[], missing: 'bn' | 'en') {
  if (missing === 'en')
    return keys.includes('address')
      ? 'English office addresses (the KML has Bangla only)'
      : 'English translation of BRAC’s Bangla text';
  if (keys.includes('union')) return 'Bangla union names (the KML has English only)';
  if (file.endsWith('offices.json')) return 'Bangla office names (the KML has English only)';
  return 'Bangla upazila names the pipeline could not find (reports/bangla-names.md)';
}

const bnName = (o: Record<string, unknown>) => {
  const n = o.name as { bn?: string | null; en?: string | null } | undefined;
  return n?.bn ?? n?.en ?? null;
};

function photoSupply(slot: keyof typeof SLOTS, slotId: string, owner: string | null): string {
  const s = SLOTS[slot];
  return `Photo for the ${s.use}${owner ? ` "${owner}"` : ''}: sources/photos/${slotId}.jpg (JPEG, PNG, WebP or TIFF; ${s.ratio} crop from the focal point; at least ${s.minWidth}px wide, 4000×3000 originals preferred), with ${slotId}.json for alt text, credit, focal point and consent_on_file`;
}

// ---- Derived values: CSV field names → fixture pointers ------------------------------------

const GLANCE: Record<string, string> = {
  'মোট ব্র্যাককর্মী': 'staff_total',
  'চলমান কর্মসূচি': 'programme_count',
  'মোট অংশগ্রহণকারী': 'participant_total',
};
/** CSV section → [chapter, pointer prefix] for derived fields named like "a.b[0].c". */
const SECTION: Record<number, [string, string]> = {
  2: ['district', ''],
  5: ['brac', ''],
  7: ['context', '/risk'],
  8: ['context', ''],
  10: ['context', '/ngos'],
  11: ['visit', '/before_you_go'],
  12: ['visit', ''],
};

const dotted = (field: string) => field.replace(/\[(\d+)\]/g, '.$1').split('.');

/**
 * Where a derived value (fixtures/content.ts `src.derive`) sits in the fixtures. Throws when
 * a field cannot be placed, so a renamed field fails the build instead of dropping out.
 */
export function derivedPointers(
  d: Manifest['derived'][number],
  district: string,
  read: (file: string) => unknown,
): { file: string; pointer: string }[] {
  const ch = (c: string) => `districts/${district}/chapters/${c}.json`;
  const indexWhere = (file: string, arr: string, pred: (o: Record<string, unknown>) => boolean) => {
    const list = resolvePointer(read(file), arr);
    const i = Array.isArray(list) ? list.findIndex((o) => pred(o as Record<string, unknown>)) : -1;
    if (i < 0) throw new Error(`derived ${d.field}: nothing in ${file} ${arr} matches`);
    return `${arr}/${i}`;
  };
  if (d.section === 3) {
    const key = GLANCE[d.field];
    if (!key) throw new Error(`derived ${d.field}: unknown glance label`);
    return [{ file: ch('brac'), pointer: `/glance/${key}` }];
  }
  if (d.section === 4) {
    const m = /^office ([^.\s]+)\.(.+)$/.exec(d.field);
    if (!m?.[1] || !m[2]) throw new Error(`derived ${d.field}: expected "office <id>.<field>"`);
    const file = `districts/${district}/offices.json`;
    const at = indexWhere(file, '/items', (o) => o.office_id === m[1]);
    return [{ file, pointer: at + pointerOf(m[2].split('.')) }];
  }
  if (d.section === 6) {
    // The award winner's posting, in every response that carries the award.
    const brac = ch('brac');
    const latest = resolvePointer(read(brac), '/awards/latest/0') as { id: string };
    return [
      { file: brac, pointer: `/awards/latest/0/${d.field}` },
      { file: `awards/district-${district}.json`, pointer: `/items/0/${d.field}` },
      { file: `awards/${latest.id}.json`, pointer: `/${d.field}` },
    ];
  }
  const sec = SECTION[d.section];
  if (!sec) throw new Error(`derived ${d.field}: no mapping for CSV row ${d.section}`);
  const [chapter, prefix] = sec;
  const file = ch(chapter);
  const parts = dotted(d.field);
  if (d.section === 11 && parts[0] === 'routes') {
    const at = indexWhere(file, `${prefix}/routes`, (o) => o.mode === parts[1]);
    return [{ file, pointer: at + pointerOf(parts.slice(2)) }];
  }
  if (d.section === 11 && parts[0] === 'contacts') {
    const label = d.field.slice('contacts.'.length);
    const at = indexWhere(
      file,
      `${prefix}/contacts`,
      (o) => (o.label as { bn: string }).bn.normalize('NFC') === label.normalize('NFC'),
    );
    return [{ file, pointer: `${at}/phone` }];
  }
  return [{ file, pointer: prefix + pointerOf(parts) }];
}

// ---- The registry -------------------------------------------------------------------------

export function buildRegistry(
  manifest: Manifest,
  read: (file: string) => unknown,
  media: MediaFile,
): Registry {
  const entries: PendingEntry[] = [];
  const pathOf = new Map(manifest.fixtures.map((f) => [f.file, f.path]));
  const schemaOf = new Map(manifest.fixtures.map((f) => [f.file, f.schema]));
  // Grouped kinds collect here first: file|kind|pattern → entry.
  const groups = new Map<string, PendingEntry>();
  const add = (
    file: string,
    keys: (string | number)[],
    value: unknown,
    kind: PendingKind,
    supply: string,
    expected: string | null = null,
    at?: { pointer: string; field: string },
  ) => {
    const schema = schemaOf.get(file) ?? '?';
    const grouped = kind === 'translation' || kind === 'optional';
    const entry: PendingEntry = {
      path: pathOf.get(file) ?? '?',
      file,
      pointer: at?.pointer ?? (grouped ? patternOf(keys) : pointerOf(keys)),
      field: at?.field ?? fieldOf(schema, keys),
      value,
      kind,
      supply,
      expected_file: expected,
      count: 1,
    };
    if (!grouped) return void entries.push(entry);
    const key = `${file}|${kind}|${entry.pointer}|${supply}`;
    const g = groups.get(key);
    if (g) g.count++;
    else groups.set(key, entry);
  };
  const warningsFor = (id: string) =>
    media.warnings.filter((w) => w.id === id).map((w) => w.problem);

  const demoDistricts = new Set<string>();
  for (const f of manifest.fixtures) {
    const m = /^districts\/(\d{2})\/chapters\//.exec(f.file);
    if (m?.[1]) demoDistricts.add(m[1]);
  }

  for (const { file, schema } of manifest.fixtures) {
    if (file.startsWith('geo/')) continue; // shapes and points only
    const doc = read(file);
    if (schema === 'SearchIndex') {
      // Positional rows: [id, slug|code, name_bn, name_en, ...].
      const idx = doc as Record<'upazilas' | 'offices', unknown[][]>;
      for (const list of ['upazilas', 'offices'] as const) {
        idx[list].forEach((row, i) => {
          if (row[2] === null)
            add(
              file,
              [list, i, 2],
              null,
              'translation',
              translationSupply(list === 'offices' ? 'offices.json' : file, [list], 'bn'),
              null,
              { pointer: `/${list}/*/2`, field: `SearchIndex.${list}[].name_bn` },
            );
        });
      }
      continue;
    }

    // District cores: content coming, and the hero photo.
    if (schema === 'DistrictCore') {
      const core = doc as { id: string; name: { bn: string; en: string | null }; tagline: unknown };
      if (core.tagline === null && !demoDistricts.has(core.id)) {
        add(
          file,
          ['tagline'],
          null,
          'district-content',
          `${core.name.bn} (${core.name.en ?? core.id}): the district's content in the demo CSV's format (rows 1–12: tagline, introduction, BRAC in the district, context, before you go), as one CSV per district`,
        );
      }
    }

    const walk = (
      node: unknown,
      keys: (string | number)[],
      parent: Record<string, unknown> | null,
    ) => {
      if (Array.isArray(node)) {
        const last = keys[keys.length - 1];
        if (node.length === 0 && typeof last === 'string' && OPTIONAL_EMPTY[last])
          add(file, keys, node, 'optional', OPTIONAL_EMPTY[last]);
        if (schema === 'StoryPage' && last === 'items' && node.length === 0)
          add(file, keys, node, 'optional', 'stories for the district (CSV row 14 asks for them)');
        node.forEach((v, i) => walk(v, [...keys, i], null));
        return;
      }
      if (!node || typeof node !== 'object') {
        const key = keys[keys.length - 1];
        if (node === null && typeof key === 'string' && parent) {
          const slotId = photoSlotId(key, parent);
          const slot = slotId ? slotOf(slotId) : null;
          if (slotId && slot) {
            add(
              file,
              keys,
              null,
              'photo',
              photoSupply(slot, slotId, bnName(parent)),
              `photos/${slotId}.jpg`,
            );
          } else if (OPTIONAL[key]) {
            const supply =
              key === 'phone' && file.endsWith('offices.json')
                ? 'office phone numbers (the KML has none; CSV row 4 "ফোন :" is empty)'
                : OPTIONAL[key];
            add(file, keys, null, 'optional', supply);
          }
        }
        return;
      }
      const o = node as Record<string, unknown>;
      // A photo that is in but still needs something (alt, credit, consent, size).
      if (typeof o.id === 'string' && Array.isArray(o.variants) && keys.length) {
        const slotId = o.id.replace(/^img_/, '');
        const problems = warningsFor(slotId);
        const slot = slotOf(slotId);
        if (problems.length && slot)
          add(
            file,
            keys,
            o.id,
            'photo',
            `The photo is in; it still needs: ${problems.join('; ')} (sources/photos/${slotId}.json)`,
            `photos/${slotId}.json`,
          );
        return;
      }
      // LText with a language missing.
      const ks = Object.keys(o);
      if (ks.length === 2 && 'bn' in o && 'en' in o) {
        if (typeof o.bn === 'string' && o.en === null) {
          add(file, keys, o, 'translation', translationSupply(file, keys, 'en'));
          return;
        }
        if (o.bn === null && typeof o.en === 'string') {
          add(file, keys, o, 'translation', translationSupply(file, keys, 'bn'));
          return;
        }
      }
      for (const [k, v] of Object.entries(o)) walk(v, [...keys, k], o);
    };
    walk(doc, [], null);
  }

  // Values the contract requires that nobody has supplied (fixtures/build.ts placeholders).
  for (const p of manifest.placeholders) {
    const doc = read(p.file);
    const keys = p.pointer
      .split('/')
      .slice(1)
      .map((k) => (/^\d+$/.test(k) ? Number(k) : unesc(k)));
    if (p.pointer.endsWith('/file')) {
      const docId = String(resolvePointer(doc, p.pointer.replace(/\/file$/, '/id')));
      const title = resolvePointer(doc, p.pointer.replace(/\/file$/, '/title/bn'));
      add(
        p.file,
        keys,
        resolvePointer(doc, p.pointer),
        'pdf',
        `The PDF of "${String(title)}": sources/reports/${docId}.pdf, with ${docId}.json for its access tier (public, staff or restricted) and language. ${p.why}`,
        `reports/${docId}.pdf`,
      );
    } else {
      add(p.file, keys, resolvePointer(doc, p.pointer), 'url', p.why);
    }
  }

  // Values read from CSV prose: BRAC confirms the reading.
  const demo = [...demoDistricts][0];
  if (demo) {
    for (const d of manifest.derived) {
      for (const at of derivedPointers(d, demo, read)) {
        const value = resolvePointer(read(at.file), at.pointer);
        if (value === undefined)
          throw new Error(`derived ${d.field}: ${at.file} ${at.pointer} does not resolve`);
        const keys = at.pointer
          .split('/')
          .slice(1)
          .map((k) => (/^\d+$/.test(k) ? Number(k) : unesc(k)));
        add(
          at.file,
          keys,
          value,
          'derived',
          `Confirm (CSV row ${d.section}, ${d.field}): ${d.how}`,
        );
      }
    }
  }

  entries.push(...groups.values());
  const order = new Map(KINDS.map((k, i) => [k, i]));
  const fileOrder = new Map(manifest.fixtures.map((f, i) => [f.file, i]));
  entries.sort(
    (a, b) =>
      (order.get(a.kind) ?? 0) - (order.get(b.kind) ?? 0) ||
      (fileOrder.get(a.file) ?? 0) - (fileOrder.get(b.file) ?? 0) ||
      cmp(a.pointer, b.pointer),
  );
  const summary = Object.fromEntries(
    KINDS.map((k) => {
      const es = entries.filter((e) => e.kind === k);
      return [k, { entries: es.length, values: es.reduce((s, e) => s + e.count, 0) }];
    }),
  ) as Registry['summary'];
  return { v: 1, generated_by: 'data-pipeline/placeholders/build.ts', summary, entries };
}

/** X-Demo-Pending values per fixture file (concrete pointers of the header kinds only). */
export function demoPending(registry: Registry): DemoPending {
  const files: Record<string, string[]> = {};
  for (const e of registry.entries) {
    if (!HEADER_KINDS.includes(e.kind) || e.pointer.includes('*')) continue;
    (files[e.file] ??= []).push(`${e.kind}:${e.pointer}`);
  }
  return {
    v: 1,
    header: 'X-Demo-Pending',
    files: Object.fromEntries(
      Object.entries(files)
        .sort(([a], [b]) => cmp(a, b))
        .map(([f, items]) => [f, [...new Set(items)].join(', ')]),
    ),
  };
}

/** Reads the committed fixtures (what the registry is built from). */
export function readFixture(file: string): unknown {
  return readJson<unknown>(path.join(FIXTURES_DIR, file));
}

export function readManifest(): Manifest {
  return readJson<Manifest>(path.join(FIXTURES_DIR, 'manifest.json'));
}

export function main(): Registry {
  const cache = new Map<string, unknown>();
  const read = (f: string) => {
    if (!cache.has(f)) cache.set(f, readFixture(f));
    return cache.get(f);
  };
  const registry = buildRegistry(readManifest(), read, readMedia());
  writeJson(REGISTRY_FILE, registry, true);
  writeJson(DEMO_PENDING_FILE, demoPending(registry), true);
  const s = registry.summary;
  console.log(
    `placeholders: ${registry.entries.length} entries → placeholders.json (${KINDS.map((k) => `${k} ${s[k].values}`).join(', ')}); X-Demo-Pending for ${Object.keys(demoPending(registry).files).length} responses → mocks/demo-pending.json`,
  );
  return registry;
}

if (isMain(import.meta.url)) main();
