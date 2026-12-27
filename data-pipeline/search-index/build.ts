// Step 4: the search index (ARCHITECTURE §5–§6): districts and upazilas with pre-normalised
// keys (names + aliases), offices with names and codes, so the client does a linear match
// with no other data loaded.
// Parents are ids into the same file (an office's district is its upazila_id's chars 3–4).
//
//   node data-pipeline/search-index/build.ts
import type { AdminMaster } from '../admin-master/build.ts';
import type { PipelineOffice } from '../kml-import/build.ts';
import { isMain } from '../lib/cli.ts';
import { gzipBytes, kb, readJson, writeJson } from '../lib/io.ts';
import { OUT } from '../lib/paths.ts';
import { searchKey } from './normalise.ts';

/** Row layouts are positional arrays to keep ~3,975 rows small; `columns` names them. */
export interface SearchIndex {
  v: 1;
  normaliser: 'search-key-v1';
  columns: {
    districts: ['id', 'slug', 'name_bn', 'name_en', 'office_count', 'keys'];
    upazilas: ['id', 'slug', 'name_bn', 'name_en', 'office_count', 'keys'];
    offices: ['office_id', 'code', 'name_bn', 'name_en', 'upazila_id'];
  };
  districts: [string, string, string | null, string, number, string[]][];
  upazilas: [string, string, string | null, string, number, string[]][];
  offices: [string, string, string | null, string, string][];
}

function keys(...names: (string | null | undefined)[]): string[] {
  const out: string[] = [];
  for (const n of names) {
    if (!n) continue;
    const k = searchKey(n);
    if (k && !out.includes(k)) out.push(k);
  }
  return out;
}

export function buildSearchIndex(master: AdminMaster, offices: PipelineOffice[]): SearchIndex {
  const byOrder = <T extends { id: string }>(xs: T[]) =>
    [...xs].sort((a, b) => a.id.localeCompare(b.id));
  return {
    v: 1,
    normaliser: 'search-key-v1',
    columns: {
      districts: ['id', 'slug', 'name_bn', 'name_en', 'office_count', 'keys'],
      upazilas: ['id', 'slug', 'name_bn', 'name_en', 'office_count', 'keys'],
      offices: ['office_id', 'code', 'name_bn', 'name_en', 'upazila_id'],
    },
    // Keys: Bangla, English, and every old or KML spelling (aliases).
    districts: byOrder(master.districts).map((d) => [
      d.id,
      d.slug,
      d.name.bn,
      d.name.en,
      d.office_count,
      keys(d.name.bn, d.name.en, ...d.aliases),
    ]),
    upazilas: byOrder(master.upazilas).map((u) => [
      u.id,
      u.slug,
      u.name.bn,
      u.name.en,
      u.office_count,
      keys(u.name.bn, u.name.en, ...u.aliases_en),
    ]),
    // Offices carry no keys column: their keys are searchKey(name_en) and searchKey(name_bn)
    // (null until BRAC supplies it), which the client derives once at load; codes match the
    // digit-normalised query ("৪৬৩" → 463). Pre-normalised office keys cost ~22 KB gz for
    // nothing the client can't compute in a few ms; without them the file is at the ~60 KB
    // gz estimate (§6).
    offices: [...offices]
      .sort((a, b) => a.office_id.localeCompare(b.office_id))
      .map((o) => [o.office_id, o.code, o.name.bn, o.name.en, o.upazila_id]),
  };
}

export function main(): SearchIndex {
  const master = readJson<AdminMaster>(OUT.adminMaster);
  const offices = readJson<PipelineOffice[]>(OUT.offices);
  const index = buildSearchIndex(master, offices);
  const bytes = writeJson(OUT.searchIndex, index);
  const gz = gzipBytes(JSON.stringify(index) + '\n');
  const rows = index.districts.length + index.upazilas.length + index.offices.length;
  console.log(
    `search-index: ${rows} rows, ${kb(bytes)} raw / ${kb(gz)} gzipped (§6 estimate ~60 KB gz)`,
  );
  return index;
}

if (isMain(import.meta.url)) main();
