// Step 7: the mock-API fixtures (ARCHITECTURE §10 item 2): Rajbari in full from BRAC's demo
// CSV, Dhaka's offices for scale, all 64 districts in admin areas and home, a district core for
// every district (the 63 without content yet are "content coming", CR-5), and the map files
// and search index as served. One JSON file per API response, laid out like the API paths, each
// validated against the contract (api/openapi.yaml) before it is written. Photos and report
// PDFs come from the images step (out/media.json): a slot with media gets it, and its
// placeholder disappears.
//
//   node data-pipeline/fixtures/build.ts
//
// Rules: CSV text verbatim (fixtures/content.ts checks every string against its section);
// values the sources do not supply are null; the few fields the contract requires but nobody
// has supplied yet are listed as placeholders in mocks/fixtures/manifest.json and the report,
// and every pending value is in data-pipeline/placeholders.json (the placeholders step).
import { readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { bundleSpec, makeValidator } from '../../tests/contract/spec.ts';
import type { AdminMaster } from '../admin-master/build.ts';
import { CHOICES } from '../choices.ts';
import { emptyMedia, type MediaFile, readMedia } from '../images/build.ts';
import type { PipelineOffice } from '../kml-import/build.ts';
import { PROGRAMME_LABELS, PROGRAMME_ORDER } from '../kml-import/programmes.ts';
import { isMain } from '../lib/cli.ts';
import { readJson, readText, writeJson, writeText } from '../lib/io.ts';
import { FIXTURES_DIR, OUT, REPORT, SOURCES } from '../lib/paths.ts';
import { nfc } from '../lib/text.ts';
import { contractNameFit, type NameFitFile } from '../name-fit/build.ts';
import {
  award,
  beforeYouGo,
  csvOffice,
  glance,
  initiatives,
  institutions,
  intro,
  ngos,
  placesAndFoods,
  programmesAndReports,
  risk,
  Source,
  tagline,
  type DistrictContext,
} from './content.ts';
import { csvSections } from './csv.ts';

/** The demo district (CSV) and the district whose offices show scale (Dhaka, 197 offices). */
export const DEMO_DISTRICT = '82';
export const SCALE_DISTRICT = '26';

/**
 * When the sources were made (file dates as Mir received them, Asia/Dhaka). Content
 * `updated_at` and Metric `as_of` come from these, not from the build clock, so the fixtures
 * are reproducible.
 */
export const SOURCE_DATES = {
  csv: '2026-09-26T16:25:00+06:00',
  csvMonth: '2026-09',
  kml: '2026-09-23T19:38:00+06:00',
  kmlMonth: '2026-09',
} as const;

export interface Fixture {
  /** API path this file answers (as in api/openapi.yaml, with ids filled in). */
  path: string;
  /** File under mocks/fixtures/. */
  file: string;
  /** components.schemas name the response is validated against. */
  schema: string;
  data: unknown;
}

export interface Placeholder {
  file: string;
  pointer: string;
  value: unknown;
  why: string;
}

export interface FixtureSet {
  fixtures: Fixture[];
  placeholders: Placeholder[];
  derived: Source['derived'];
  /** Ids in out/media.json that no fixture slot uses (a misnamed file, a slot with no item). */
  unusedMedia: string[];
}

type Office = Omit<PipelineOffice, 'source'>;

const latest = (...ds: string[]) => ds.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b));

function contractOffice(o: PipelineOffice): Office {
  const { source: _source, ...rest } = o;
  void _source;
  return rest;
}

export function buildFixtures(
  master: AdminMaster,
  offices: PipelineOffice[],
  csvText: string,
  nameFit: NameFitFile,
  geo: { national: unknown; district: (id: string) => unknown; upazilas: (id: string) => unknown },
  searchIndex: unknown,
  media: MediaFile = emptyMedia(),
): FixtureSet {
  const src = new Source(csvSections(csvText));
  const placeholders: Placeholder[] = [];
  // Media by slot id (images/build.ts); every lookup is recorded so unused files are reported.
  const usedMedia = new Set<string>();
  const image = (slot: string) => {
    const img = media.images[slot];
    if (!img) return null;
    usedMedia.add(slot);
    return img;
  };
  // CHOICES.countCsps: whether CSPs count in every branch figure (Decision 12).
  const shown = (a: { office_count: number; branch_count: number }) =>
    CHOICES.countCsps ? a.office_count : a.branch_count;
  const district = master.districts.find((d) => d.id === DEMO_DISTRICT);
  if (!district?.name.bn) throw new Error(`district ${DEMO_DISTRICT} missing`);
  const upazilas = master.upazilas
    .filter((u) => u.district_id === DEMO_DISTRICT)
    .sort((a, b) => a.order - b.order);
  const ctx: DistrictContext = { district, upazilas, master, asOf: SOURCE_DATES.csvMonth };
  const updatedAt = (id: string) =>
    id === DEMO_DISTRICT ? latest(SOURCE_DATES.csv, SOURCE_DATES.kml) : SOURCE_DATES.kml;
  const upOrder = new Map(master.upazilas.map((u) => [u.id, u.order]));
  const marks = readJson<Record<string, string>>(path.join(OUT.geoDir, 'marks.json'));
  const neighbours = readJson<Record<string, string[]>>(path.join(OUT.geoDir, 'neighbours.json'));

  // ---- Offices (KML), with the one Bangla name the CSV gives (row 4) ----------------------
  const csvOff = csvOffice(src);
  // NFC first: the CSV and the KML encode ড় differently (precomposed vs base + nukta).
  const squashKey = (s: string) => nfc(s).replace(/\s+/g, '');
  const officeList = (districtId: string) => {
    const items = offices
      .filter((o) => o.district_id === districtId)
      .map(contractOffice)
      .map((o) => {
        if (!squashKey(o.address.bn).startsWith(squashKey(csvOff.address))) return o;
        src.derive(
          4,
          `office ${o.office_id}.name.bn`,
          csvOff.name,
          'the CSV office whose address matches this KML address',
        );
        return { ...o, name: { ...o.name, bn: csvOff.name } };
      })
      .sort(
        (a, b) =>
          (upOrder.get(a.upazila_id) ?? 0) - (upOrder.get(b.upazila_id) ?? 0) ||
          (a.name.bn ?? a.name.en).localeCompare(b.name.bn ?? b.name.en, 'bn'),
      );
    return { district_id: districtId, updated_at: SOURCE_DATES.kml, total: items.length, items };
  };
  const demoOffices = officeList(DEMO_DISTRICT);
  if (!demoOffices.items.some((o) => o.name.bn === csvOff.name)) {
    throw new Error(`CSV row 4 office "${csvOff.name}" matches no KML office`);
  }

  // ---- Admin areas and home ---------------------------------------------------------------
  const usedCodes = new Set(offices.flatMap((o) => o.programmes));
  const adminAreas = {
    updated_at: latest(...master.districts.map((d) => updatedAt(d.id))),
    divisions: master.divisions.map((d) => ({ id: d.id, name: d.name, order: d.order })),
    districts: master.districts.map((d) => ({
      id: d.id,
      slug: d.slug,
      aliases: d.aliases,
      name: d.name,
      division_id: d.division_id,
      order: d.order,
      branch_count: shown(d),
      upazila_count: d.upazila_count,
      updated_at: updatedAt(d.id),
    })),
    upazilas: master.upazilas.map((u) => ({
      id: u.id,
      district_id: u.district_id,
      slug: u.slug,
      name: u.name,
      order: u.order,
    })),
    programme_glossary: PROGRAMME_ORDER.filter((c) => usedCodes.has(c)).map((code) => ({
      code,
      label: PROGRAMME_LABELS[code],
      expansion: null,
    })),
  };

  const upazilasWithOffices = master.upazilas.filter((u) => shown(u) > 0).length;
  const home = {
    national: {
      branches: offices.filter((o) => CHOICES.countCsps || o.type !== 'csp').length,
      upazilas_with_branches: {
        value: upazilasWithOffices,
        qualifier: 'exact',
        as_of: SOURCE_DATES.kmlMonth,
        source: 'BRAC Microfinance Branch Map KML, spatial join on upazila.json',
      },
      divisions: master.divisions.length,
    },
    divisions: master.divisions.map((dv) => {
      const ds = master.districts.filter((d) => d.division_id === dv.id);
      return {
        id: dv.id,
        name: dv.name,
        order: dv.order,
        district_count: ds.length,
        branch_count: ds.reduce((s, d) => s + shown(d), 0),
        districts: ds.map((d) => ({
          id: d.id,
          slug: d.slug,
          name: d.name,
          branch_count: shown(d),
          order: d.order,
        })),
      };
    }),
    featured_district: null,
    featured_award: null,
    latest_stories: [],
    data_updated_at: adminAreas.updated_at,
  };

  // ---- Rajbari core and chapters (CSV) ----------------------------------------------------
  const csvAt = SOURCE_DATES.csv;
  const id = DEMO_DISTRICT;
  const intr = intro(src);
  const { programmes, reports } = programmesAndReports(src);
  const microfinanceAreas = [
    ...new Set(
      demoOffices.items
        .filter((o) => o.programmes.some((p) => ['dabi', 'progoti', 'bcup'].includes(p)))
        .map((o) => o.upazila_id),
    ),
  ].sort();
  const aw = award(src, ctx);
  const awardId = `awd_${id}_${aw.year}_1`;
  const awardSummary = {
    id: awardId,
    year: aw.year,
    name: aw.name,
    photo: image(awardId),
    designation: aw.designation,
    programme: aw.programme,
    posting: aw.posting,
    tenure_years: aw.tenure_years,
    quote: null,
    bio_short: null,
  };
  const documents = reports
    .sort((a, b) => b.year - a.year || (a.scope === 'district' ? -1 : 1))
    .map((r, i) => {
      const docId = `doc_${id}_${r.year}_${r.scope}`;
      const pdf = media.docs[docId];
      if (pdf) usedMedia.add(docId);
      else
        placeholders.push({
          file: `districts/${id}/chapters/brac.json`,
          pointer: `/documents/latest/${i}/file`,
          value: 'url, bytes, access',
          why: `CSV row 5 names "${r.title.bn}" but supplies no PDF: url is a mock path, bytes 1, access public until BRAC sends the file and its tier`,
        });
      return {
        id: docId,
        title: r.title,
        scope: r.scope,
        year: r.year,
        language: pdf?.language ?? 'bn',
        file: {
          // Restricted files have no list URL (GET /documents/{id}/download gives one).
          url: pdf?.access === 'restricted' ? null : (pdf?.url ?? `/mock-media/docs/${docId}.pdf`),
          mime: 'application/pdf',
          bytes: pdf?.bytes ?? 1,
          pages: pdf?.pages ?? null,
        },
        access: pdf?.access ?? 'public',
        district_id: r.scope === 'district' ? id : null,
        division_id: district.division_id,
      };
    });
  // District cores: Rajbari from the CSV; the other 63 are "content coming" (CR-5): the same
  // template with tagline null and every chapter has_content false, dated by the KML.
  const districtCore = (d: AdminMaster['districts'][number], content: boolean) => ({
    id: d.id,
    slug: d.slug,
    aliases: d.aliases,
    name: d.name,
    name_fit: contractNameFit(nameFit, d.id),
    division_id: d.division_id,
    tagline: content ? tagline(src) : null,
    hero_image: image(`hero_${d.id}`),
    stats: {
      upazila_count: d.upazila_count,
      branch_count: shown(d),
      area_km2: d.area_km2,
    },
    mark_path: marks[d.id],
    neighbours: neighbours[d.id] ?? [],
    chapters: (['district', 'brac', 'context', 'visit'] as const).map((c) => ({
      id: c,
      has_content: content,
      updated_at: content ? csvAt : SOURCE_DATES.kml,
    })),
    updated_at: content ? latest(csvAt, demoOffices.updated_at) : SOURCE_DATES.kml,
  });
  const cores = master.districts.map((d) => districtCore(d, d.id === id));
  const govPortalUrl = CHOICES.govPortalUrl(district.slug);
  placeholders.push({
    file: `districts/${id}/chapters/district.json`,
    pointer: '/intro/gov_portal_url',
    value: govPortalUrl,
    why: 'CSV row 2 says "(Hyperlink to Govt site)" without the URL; this is the national portal pattern, BRAC to confirm',
  });
  const chapterDistrict = {
    district_id: id,
    chapter: 'district',
    updated_at: csvAt,
    intro: {
      body: intr.body,
      gov_portal_url: govPortalUrl,
      facts: [],
      rivers: intr.rivers,
      major_crops: null,
    },
  };
  const chapterBrac = {
    district_id: id,
    chapter: 'brac',
    updated_at: csvAt,
    glance: glance(src, ctx),
    programmes: programmes.map((p, i) => ({
      programme_id: `prg_${id}_${i + 1}`,
      name: p.name,
      sub_programmes: p.subs,
      participants: null,
      areas_covered: i === 0 && /মাইক্রোফাইন্যান্স/u.test(p.name.bn) ? microfinanceAreas : null,
      image: image(`prg_${id}_${i + 1}`),
      order: i + 1,
    })),
    documents: { latest: documents.slice(0, 3), total: documents.length },
    awards: { latest: [awardSummary], total: 1 },
  };
  if (chapterBrac.programmes[0]?.areas_covered) {
    src.derive(
      5,
      'programmes[0].areas_covered',
      microfinanceAreas,
      'upazilas with a Dabi, Progoti or BCUP office in the KML',
    );
  }
  const chapterContext = {
    district_id: id,
    chapter: 'context',
    updated_at: csvAt,
    risk: risk(src, ctx),
    institutions: institutions(src).map((x, i) => ({
      institution_id: `ins_${id}_${i + 1}`,
      ...x,
      photo: image(`ins_${id}_${i + 1}`),
      location: null,
      url: null,
      order: i + 1,
    })),
    initiatives: initiatives(src).map((x, i) => ({
      initiative_id: `ini_${id}_${i + 1}`,
      ...x,
      lead_agency: null,
      doc_link: null,
      order: i + 1,
    })),
    ngos: ngos(src, ctx),
  };
  const visit = beforeYouGo(src, ctx);
  const pf = placesAndFoods(src, ctx);
  const chapterVisit = {
    district_id: id,
    chapter: 'visit',
    updated_at: csvAt,
    before_you_go: visit,
    places: pf.places.map((p, i) => ({
      place_id: `plc_${id}_${i + 1}`,
      ...p,
      photo: image(`plc_${id}_${i + 1}`),
      location: null,
      order: i + 1,
    })),
    foods: pf.foods.map((f, i) => ({
      food_id: `fod_${id}_${i + 1}`,
      ...f,
      location: null,
      photo: image(`fod_${id}_${i + 1}`),
      recipe_url: null,
      order: i + 1,
    })),
  };

  const page = <T>(items: T[]) => ({ items, next_cursor: null, total: items.length });
  const fixtures: Fixture[] = [
    { path: '/admin-areas', file: 'admin-areas.json', schema: 'AdminAreas', data: adminAreas },
    { path: '/home', file: 'home.json', schema: 'Home', data: home },
    ...cores.map((c) => ({
      path: `/districts/${c.id}`,
      file: `districts/${c.id}.json`,
      schema: 'DistrictCore',
      data: c,
    })),
    ...(
      [
        ['district', 'ChapterDistrict', chapterDistrict],
        ['brac', 'ChapterBrac', chapterBrac],
        ['context', 'ChapterContext', chapterContext],
        ['visit', 'ChapterVisit', chapterVisit],
      ] as const
    ).map(([c, schema, data]) => ({
      path: `/districts/${id}/chapters/${c}`,
      file: `districts/${id}/chapters/${c}.json`,
      schema,
      data,
    })),
    ...[DEMO_DISTRICT, SCALE_DISTRICT].map((d) => ({
      path: `/districts/${d}/offices`,
      file: `districts/${d}/offices.json`,
      schema: 'OfficeList',
      data: d === DEMO_DISTRICT ? demoOffices : officeList(d),
    })),
    // CSV row 14 asks for stories but supplies none yet.
    {
      path: `/stories?district_id=${id}`,
      file: `stories/district-${id}.json`,
      schema: 'StoryPage',
      data: page([]),
    },
    {
      path: `/awards?district_id=${id}`,
      file: `awards/district-${id}.json`,
      schema: 'AwardPage',
      data: page([awardSummary]),
    },
    {
      path: `/awards/${awardSummary.id}`,
      file: `awards/${awardSummary.id}.json`,
      schema: 'AwardWinner',
      data: { ...awardSummary, bio_full: null, featured_on_home: false },
    },
    {
      path: `/documents?district_id=${id}`,
      file: `documents/district-${id}.json`,
      schema: 'DocumentPage',
      data: page(documents),
    },
    { path: '/geo/national', file: 'geo/national.json', schema: 'GeoNational', data: geo.national },
    // Every district's map, so that the demo can show any of them up close; upazila detail for two.
    ...master.districts.map(({ id: d }) => ({
      path: `/geo/districts/${d}`,
      file: `geo/districts/${d}.json`,
      schema: 'GeoDistrict' as const,
      data: geo.district(d),
    })),
    ...[DEMO_DISTRICT, SCALE_DISTRICT].map((d) => ({
      path: `/geo/districts/${d}/upazilas`,
      file: `geo/districts/${d}/upazilas.json`,
      schema: 'GeoUpazilaDetail' as const,
      data: geo.upazilas(d),
    })),
    { path: '/search-index', file: 'search-index.json', schema: 'SearchIndex', data: searchIndex },
  ];
  const unusedMedia = [...Object.keys(media.images), ...Object.keys(media.docs)]
    .filter((k) => !usedMedia.has(k))
    .sort();
  return { fixtures, placeholders, derived: src.derived, unusedMedia };
}

/** Validates every fixture against its contract schema; returns the failures. */
export function validateFixtures(fixtures: Fixture[], spec = bundleSpec()): string[] {
  const validate = makeValidator(spec);
  const errors: string[] = [];
  for (const f of fixtures) {
    const err = validate({ $ref: `#/components/schemas/${f.schema}` }, f.data);
    if (err) errors.push(`${f.file} (${f.schema}):\n${err}`);
  }
  return errors;
}

export function fixturesReport(set: FixtureSet): string {
  const comingSoon = set.fixtures.filter(
    (f) => f.schema === 'DistrictCore' && f.file !== `districts/${DEMO_DISTRICT}.json`,
  ).length;
  const count = (f: Fixture) => {
    const d = f.data as Record<string, unknown>;
    const arr = ['items', 'districts', 'upazilas', 'offices'].find((k) => Array.isArray(d[k]));
    return arr ? `${(d[arr] as unknown[]).length} ${arr}` : '';
  };
  return [
    '# Fixtures',
    '',
    'Generated by `data-pipeline/fixtures/build.ts` into `mocks/fixtures/` (one file per API response; `manifest.json` maps API paths to files). Every file is validated against `api/openapi.yaml` before it is written.',
    '',
    `Sources: BRAC demo CSV (${SOURCE_DATES.csv}), BRAC Microfinance Branch Map KML (${SOURCE_DATES.kml}), upazila.json, and the pipeline's admin master, geo, name-fit and search index. CSV text is verbatim; English is null unless it comes from upazila.json or the KML.`,
    '',
    '| API path | File | Schema | Rows |',
    '| --- | --- | --- | --- |',
    ...set.fixtures
      .filter((f) => f.schema !== 'DistrictCore' || f.file === `districts/${DEMO_DISTRICT}.json`)
      .map((f) => `| \`${f.path}\` | \`${f.file}\` | ${f.schema} | ${count(f)} |`),
    `| \`/districts/{id}\` (the other ${comingSoon}) | \`districts/{id}.json\` | DistrictCore | content coming (CR-5) |`,
    '',
    '## Placeholders (required by the contract, not supplied yet)',
    '',
    ...(set.placeholders.length
      ? set.placeholders.map((p) => `- \`${p.file}\` \`${p.pointer}\`: ${p.why}.`)
      : ['None.']),
    '',
    'Every pending value (these, missing photos and translations, derived values to confirm, the districts still to come) is listed in `data-pipeline/placeholders.json`; `pnpm data:pending` prints it.',
    '',
    ...(set.unusedMedia.length
      ? [
          '## Media no fixture uses',
          '',
          'These files in `sources/photos/` or `sources/reports/` match no slot (check the name against `pnpm data:pending`):',
          '',
          ...set.unusedMedia.map((id) => `- \`${id}\``),
          '',
        ]
      : []),
    '## Derived values (how a structured field was read from the CSV text)',
    '',
    '| CSV row | Field | Value | How |',
    '| --- | --- | --- | --- |',
    ...set.derived.map(
      (d) =>
        `| ${d.section} | ${d.field} | ${JSON.stringify(d.value).replace(/\|/g, '\\|')} | ${d.how} |`,
    ),
    '',
    '## Not in the CSV (null until BRAC supplies it)',
    '',
    '- Photos everywhere (hero, programmes, institutions, places, foods, the award winner): the CSV marks "(ছবি)" but attaches none. They drop in by file name (`docs/handoff/BRAC-INTAKE.md`).',
    '- Geo-locations of institutions, places, foods and accommodation; hazard months; per-programme participants; NGO work areas; initiative lead agencies and documents; journey times.',
    '- English translations of all CSV text.',
    '- Phones for offices (the CSV row 4 "ফোন :" is empty; the KML has none). Offices other than branches and CSPs (regional, area, BLC, BCDM, Aarong, AAF, BRAC Healthcare): the CSV lists the types, no rows.',
    '- Stories (CSV row 14) and the award biography ("(শর্ট স্টোরি)").',
    '',
  ].join('\n');
}

export function main(): FixtureSet {
  const master = readJson<AdminMaster>(OUT.adminMaster);
  const offices = readJson<PipelineOffice[]>(OUT.offices);
  const nameFit = readJson<NameFitFile>(OUT.nameFit);
  const geoFile = (...p: string[]) => readJson<unknown>(path.join(OUT.geoDir, ...p));
  const set = buildFixtures(
    master,
    offices,
    readText(SOURCES.csv),
    nameFit,
    {
      national: geoFile('national.json'),
      district: (d) => geoFile('districts', `${d}.json`),
      upazilas: (d) => geoFile('upazila', `${d}.json`),
    },
    readJson<unknown>(OUT.searchIndex),
    readMedia(),
  );
  const errors = validateFixtures(set.fixtures);
  if (errors.length) throw new Error(`fixtures do not match the contract:\n${errors.join('\n\n')}`);

  // Rewrite the folder from scratch so a dropped fixture does not linger.
  for (const entry of readdirSync(FIXTURES_DIR)) {
    if (entry !== 'README.md')
      rmSync(path.join(FIXTURES_DIR, entry), { recursive: true, force: true });
  }
  // Content is pretty (people read and diff it); map files and the index stay compact, as served.
  for (const f of set.fixtures) {
    writeJson(path.join(FIXTURES_DIR, f.file), f.data, !/^(geo\/|search-index)/.test(f.file));
  }
  writeJson(
    path.join(FIXTURES_DIR, 'manifest.json'),
    {
      v: 1,
      generated_by: 'data-pipeline/fixtures/build.ts',
      sources: SOURCE_DATES,
      fixtures: set.fixtures.map(({ path: p, file, schema }) => ({ path: p, file, schema })),
      placeholders: set.placeholders,
      // How each structured value was read from the CSV prose (BRAC to confirm; the
      // placeholders step maps them to fixture pointers).
      derived: set.derived,
    },
    true,
  );
  writeText(REPORT.fixtures, fixturesReport(set));
  console.log(
    `fixtures: ${set.fixtures.length} files, all contract-valid; ${set.derived.length} derived values, ${set.placeholders.length} placeholders`,
  );
  for (const id of set.unusedMedia) console.log(`  ! media ${id} matches no slot (unused)`);
  return set;
}

if (isMain(import.meta.url)) main();
