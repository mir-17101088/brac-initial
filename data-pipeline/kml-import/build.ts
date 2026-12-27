// Step 2: KML → offices.json (contract Office shape plus the KML's raw values) and the
// data-quality report for BRAC (reports/data-quality.md).
//
//   node data-pipeline/kml-import/build.ts
import type { AdminMaster } from '../admin-master/build.ts';
import { isMain } from '../lib/cli.ts';
import { metres } from '../lib/geo.ts';
import { readJson, writeJson, writeText } from '../lib/io.ts';
import { OUT, REPORT } from '../lib/paths.ts';
import { cpLength, hasBangla, looseKey, squash } from '../lib/text.ts';
import { loadUpazilas } from '../lib/upazilas.ts';
import {
  assignIds,
  joinOffices,
  loadPlacemarks,
  TRUNCATION_MIN,
  type JoinedOffice,
} from './offices.ts';
import { PROGRAMME_LABELS, PROGRAMME_ORDER } from './programmes.ts';

/** Office as the contract shapes it (api/schemas/office.yaml), plus `source` for BRAC. */
export interface PipelineOffice {
  office_id: string;
  code: string;
  type: 'branch' | 'csp';
  category: 'dabi_progoti' | 'dabi' | 'progoti' | 'csp';
  csp_type: 'dabi' | 'progoti' | null;
  /** The KML has English names only: bn stays null until BRAC supplies it (D6, CR-1). */
  name: { bn: string | null; en: string };
  programmes: string[];
  address: { bn: string; en: null };
  /** English only in the KML (CR-1). */
  union: { bn: string | null; en: string } | null;
  upazila_id: string;
  district_id: string;
  division_id: string;
  location: { lat: number; lon: number };
  phone: null;
  source: {
    kml_index: number;
    programs_raw: string;
    location_category_raw: string;
    address_maybe_cut: boolean;
    kml_district: string;
    kml_upazila: string;
    kml_division: string;
    cdata_fields: string[];
  };
}

const round6 = (n: number): number => Math.round(n * 1e6) / 1e6;

export function toPipelineOffices(offices: JoinedOffice[]): PipelineOffice[] {
  const ids = assignIds(offices);
  return offices.map((o) => ({
    office_id: ids.get(o) as string,
    code: o.code,
    type: o.type,
    category: o.category,
    csp_type: o.cspType,
    name: { bn: null, en: o.nameEn },
    programmes: o.programmes,
    address: { bn: o.addressBn, en: null },
    union: o.unionEn ? { bn: null, en: o.unionEn } : null,
    upazila_id: o.upazilaId,
    district_id: o.districtId,
    division_id: o.divisionId,
    location: { lat: round6(o.lat), lon: round6(o.lon) },
    phone: null,
    source: {
      kml_index: o.kmlIndex,
      programs_raw: o.raw.programs,
      location_category_raw: o.raw.locationCategory,
      address_maybe_cut: o.addressTruncated,
      kml_district: o.raw.district,
      kml_upazila: o.raw.upazila,
      kml_division: o.raw.division,
      cdata_fields: o.raw.cdataFields,
    },
  }));
}

// ---- Data-quality report ---------------------------------------------------------------

function table(head: string[], rows: (string | number)[][]): string {
  return [
    `| ${head.join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');
}

function tally<T>(items: T[], key: (t: T) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const i of items) m.set(key(i), (m.get(key(i)) ?? 0) + 1);
  return m;
}

export interface QualityFacts {
  placemarks: number;
  byType: Record<string, number>;
  byCategory: Record<string, number>;
  cspTypes: Record<string, number>;
  duplicateCodes: { code: string; offices: JoinedOffice[] }[];
  addressMaxRaw: number;
  addressMaybeCut: number;
  addressEndsOpen: number;
  banglaNames: number;
  nameMaxLength: number;
  programmeVariants: { raw: string; count: number; codes: string[] }[];
  cdata: Record<string, number>;
  joinNearest: number;
  districtDisagree: JoinedOffice[];
  upazilaDisagree: number;
  kmlPairs: number;
  kmlPairsUnmatched: number;
  categoryMismatch: JoinedOffice[];
  upazilasWithOffices: number;
}

export function qualityFacts(offices: JoinedOffice[], master: AdminMaster): QualityFacts {
  const byCode = new Map<string, JoinedOffice[]>();
  for (const o of offices) byCode.set(o.code, [...(byCode.get(o.code) ?? []), o]);
  const districtById = new Map(master.districts.map((d) => [d.id, d]));
  const upById = new Map(master.upazilas.map((u) => [u.id, u]));

  // A KML district value names a polygon district when it equals its name or an alias.
  const districtKey = new Map<string, string>();
  for (const d of master.districts) {
    districtKey.set(looseKey(d.name.en), d.id);
    for (const a of d.aliases) districtKey.set(looseKey(a), d.id);
  }
  const districtDisagree = offices.filter(
    (o) => districtKey.get(looseKey(o.raw.district)) !== o.districtId,
  );

  const upazilaNames = (id: string): string[] => {
    const u = upById.get(id);
    return u ? [u.name.en, ...u.aliases_en].map(looseKey) : [];
  };
  const upazilaDisagree = offices.filter(
    (o) => !upazilaNames(o.upazilaId).includes(looseKey(o.raw.upazila)),
  ).length;

  // AR-15 counted distinct KML (district, upazila) text pairs that name no polygon unit.
  const pairs = new Set(offices.map((o) => `${o.raw.district}|${o.raw.upazila}`));
  const polygonPairs = new Set(
    master.upazilas.map(
      (u) => `${looseKey(districtById.get(u.district_id)?.name.en ?? '')}|${looseKey(u.name.en)}`,
    ),
  );
  const unmatched = [...pairs].filter((p) => {
    const [d, u] = p.split('|') as [string, string];
    const did = districtKey.get(looseKey(d));
    const dName = did ? looseKey(districtById.get(did)?.name.en ?? '') : looseKey(d);
    return !polygonPairs.has(`${dName}|${looseKey(u)}`);
  });

  const variants = tally(offices, (o) => o.raw.programs);
  const sample = new Map(offices.map((o) => [o.raw.programs, o.programmes]));

  const expectedCategory = (o: JoinedOffice): string | null => {
    if (o.type === 'csp') return null;
    const d = o.programmes.includes('dabi');
    const p = o.programmes.includes('progoti');
    return d && p ? 'dabi_progoti' : d ? 'dabi' : p ? 'progoti' : null;
  };

  return {
    placemarks: offices.length,
    byType: Object.fromEntries(tally(offices, (o) => o.type)),
    byCategory: Object.fromEntries(tally(offices, (o) => o.raw.locationCategory)),
    cspTypes: Object.fromEntries(
      tally(
        offices.filter((o) => o.type === 'csp'),
        (o) => o.raw.cspType || '(empty)',
      ),
    ),
    duplicateCodes: [...byCode.entries()]
      .filter(([, v]) => v.length > 1)
      .map(([code, v]) => ({ code, offices: v })),
    addressMaxRaw: Math.max(...offices.map((o) => cpLength(squash(o.raw.address)))),
    addressMaybeCut: offices.filter((o) => o.addressTruncated).length,
    addressEndsOpen: offices.filter((o) => o.addressTruncated && !/[।.)\]]$/.test(o.addressBn))
      .length,
    banglaNames: offices.filter((o) => hasBangla(o.nameEn)).length,
    nameMaxLength: Math.max(...offices.map((o) => cpLength(o.nameEn))),
    programmeVariants: [...variants.entries()]
      .map(([raw, count]) => ({ raw, count, codes: sample.get(raw) ?? [] }))
      .sort((a, b) => b.count - a.count),
    cdata: Object.fromEntries(
      tally(
        offices.flatMap((o) => o.raw.cdataFields.map((f) => ({ f }))),
        (x) => x.f,
      ),
    ),
    joinNearest: offices.filter((o) => o.join === 'nearest').length,
    districtDisagree,
    upazilaDisagree,
    kmlPairs: pairs.size,
    kmlPairsUnmatched: unmatched.length,
    categoryMismatch: offices.filter((o) => {
      const e = expectedCategory(o);
      return e !== null && e !== o.category;
    }),
    upazilasWithOffices: new Set(offices.map((o) => o.upazilaId)).size,
  };
}

export function qualityReport(
  offices: JoinedOffice[],
  master: AdminMaster,
  ids: Map<JoinedOffice, string>,
): string {
  const f = qualityFacts(offices, master);
  const dName = (id: string): string => master.districts.find((d) => d.id === id)?.name.en ?? id;
  const uName = (id: string): string => master.upazilas.find((u) => u.id === id)?.name.en ?? id;
  const csp = f.byType['csp'] ?? 0;
  const L: string[] = [];
  L.push(
    '# Data-quality report: BRAC Microfinance Branch Map (KML) and upazila.json',
    '',
    'Generated by `data-pipeline/kml-import/build.ts` from the files in `data-pipeline/sources/`. ' +
      'For BRAC: each section ends with what we need from you. Counts are exact unless marked "~".',
    '',
    '## Summary',
    '',
    table(
      ['Check', 'Result'],
      [
        [
          'Placemarks',
          `${f.placemarks.toLocaleString('en-US')} (${(f.byType['branch'] ?? 0).toLocaleString('en-US')} branches, ${csp} CSPs)`,
        ],
        [
          'Spatial join',
          `${f.placemarks - f.joinNearest} inside an upazila polygon, ${f.joinNearest} outside (joined to the nearest)`,
        ],
        [
          'Upazilas with at least one office',
          `${f.upazilasWithOffices} of ${master.upazilas.length}`,
        ],
        ['Duplicate branch codes', `${f.duplicateCodes.length} codes used twice`],
        [
          'Addresses possibly cut',
          `${f.addressMaybeCut.toLocaleString('en-US')} at ${TRUNCATION_MIN}+ code points (longest ${f.addressMaxRaw})`,
        ],
        [
          'Bangla branch names',
          `${f.banglaNames} (all names are English, longest ${f.nameMaxLength} characters)`,
        ],
        [
          '"Programs" spellings',
          `${f.programmeVariants.length} variants of ${PROGRAMME_ORDER.length} programme tokens`,
        ],
        [
          'Values wrapped in CDATA',
          Object.entries(f.cdata)
            .map(([k, v]) => `${k} ${v}`)
            .join(', '),
        ],
        [
          'KML district ≠ polygon district',
          `${f.districtDisagree.length} offices (after matching spellings)`,
        ],
        ['KML upazila ≠ polygon upazila', `${f.upazilaDisagree} offices`],
      ],
    ),
    '',
    "Which source decides an office's district and upazila: the polygon its point falls in (D5 c). " +
      "The KML's own District and Upazila text is kept for reference and listed below where it disagrees.",
    '',
  );

  // Rajbari.
  const rajPoly = offices.filter((o) => o.districtId === '82');
  const rajField = offices.filter((o) => looseKey(o.raw.district) === 'rajbari');
  const polyByUp = tally(rajPoly, (o) => uName(o.upazilaId));
  const fieldByUp = tally(rajField, (o) => o.raw.upazila);
  const swaps = offices.filter(
    (o) => (o.districtId === '82') !== (looseKey(o.raw.district) === 'rajbari'),
  );
  L.push(
    '## Rajbari (the demo district)',
    '',
    `Both methods count ${rajPoly.length} offices, but the split by upazila differs:`,
    '',
    table(
      ['Upazila (polygon)', 'By polygon', 'KML Upazila text', 'By KML text'],
      [...polyByUp.keys()].sort().map((u) => {
        const alias =
          master.upazilas.find((x) => x.name.en === u && x.district_id === '82')?.aliases_en ?? [];
        const kmlName =
          [...fieldByUp.keys()].find(
            (k) => looseKey(k) === looseKey(u) || alias.map(looseKey).includes(looseKey(k)),
          ) ?? '—';
        return [u, polyByUp.get(u) ?? 0, kmlName, fieldByUp.get(kmlName) ?? 0];
      }),
    ),
    '',
    'The two offices that swap with Faridpur:',
    '',
    table(
      ['Office', 'Code', 'KML says', 'Point falls in'],
      swaps.map((o) => [
        o.nameEn,
        o.code,
        `${o.raw.upazila}, ${o.raw.district}`,
        `${uName(o.upazilaId)}, ${dName(o.districtId)}`,
      ]),
    ),
    '',
    '**Need from BRAC:** confirm which upazila each of these two offices belongs to; if the KML text is right, the coordinates need fixing.',
    '',
  );

  // Duplicate codes.
  L.push(
    '## Duplicate branch codes',
    '',
    'A code cannot be the office key, so each office gets a surrogate `office_id` (AR-18): `ofc_` + code for branches, `csp_` + code for CSPs, with `-2` for a repeat within a type (in KML order).',
    '',
    table(
      ['Code', 'office_id', 'Type', 'Name', 'Upazila, district (polygon)', 'Point'],
      f.duplicateCodes.flatMap(({ code, offices: os }) =>
        os.map((o) => [
          code,
          ids.get(o) ?? '',
          o.type,
          o.nameEn,
          `${uName(o.upazilaId)}, ${dName(o.districtId)}`,
          `${o.lat.toFixed(6)}, ${o.lon.toFixed(6)}`,
        ]),
      ),
    ),
    '',
    `**Need from BRAC:** a unique code (or an id) for each office. ${f.duplicateCodes
      .map(
        ({ code, offices: os }) =>
          `Code ${code}: ${os.map((o) => o.type).join(' + ')}, ${(metres([os[0]?.lon ?? 0, os[0]?.lat ?? 0], [os[1]?.lon ?? 0, os[1]?.lat ?? 0]) / 1000).toFixed(1)} km apart`,
      )
      .join('; ')}.`,
    '',
  );

  // Addresses.
  L.push(
    '## Addresses',
    '',
    `The Address field is Bangla only and appears cut by the export at about 93–100 code points: ${f.addressMaybeCut.toLocaleString('en-US')} of ${f.placemarks.toLocaleString('en-US')} addresses are ${TRUNCATION_MIN} code points or longer (the longest is ${f.addressMaxRaw}), and ${f.addressEndsOpen.toLocaleString('en-US')} of those end without a closing mark. For example Pirojpur sadar ends "থানা:- পিরোজপু". Some addresses contain a line break, which the pipeline folds into a space. The contract allows 250 code points and the UI never cuts an address.`,
    '',
    '**Need from BRAC:** the full addresses (and, for the design, an English address and a phone number per office; the KML has neither).',
    '',
    '## Names',
    '',
    `All ${f.placemarks.toLocaleString('en-US')} names are English (longest ${f.nameMaxLength} characters); none is in Bangla. Bangla names are not transliterated by the pipeline (D6): \`name.bn\` stays null until BRAC supplies it. Union names are English only too.`,
    '',
    '**Need from BRAC:** Bangla office and union names (D6), or a decision to show the English names in the Bangla UI.',
    '',
  );

  // Programmes.
  L.push(
    '## Programmes ("Programs" field)',
    '',
    `${f.programmeVariants.length} spellings of ${PROGRAMME_ORDER.length} tokens: order varies ("Progoti Dabi"), and CSP rows repeat a programme ("Dabi Dabi CSP"). The pipeline maps them through one table (\`kml-import/programmes.ts\`), removes repeats, sorts them in a fixed order and keeps the raw value next to the result. An unknown token stops the pipeline.`,
    '',
    table(
      ['Token', 'Code', 'Label bn', 'Label en'],
      PROGRAMME_ORDER.map((c) => {
        const l = PROGRAMME_LABELS[c];
        return [l?.en ?? c, c, l?.bn ?? '', l?.en ?? ''];
      }),
    ),
    '',
    table(
      ['Raw value', 'Offices', 'Normalised'],
      f.programmeVariants.map((v) => [`"${v.raw}"`, v.count, v.codes.join(', ')]),
    ),
    '',
    `Location_Category vs Programs: ${f.categoryMismatch.length} branches whose category disagrees with their programme list.` +
      (f.categoryMismatch.length
        ? ' ' +
          f.categoryMismatch
            .slice(0, 10)
            .map(
              (o) => `${o.nameEn} (${o.code}: "${o.raw.locationCategory}" / "${o.raw.programs}")`,
            )
            .join('; ')
        : ''),
    '',
    '**Need from BRAC:** the expansions of BCUP, SCDP, NCDP and IDP for the glossary (null until then), and which spelling of "দাবী"/"দাবি" to use (the demo CSV has both).',
    '',
  );

  // Categories.
  L.push(
    '## Office types and CSPs',
    '',
    table(
      ['Location_Category', 'Offices'],
      Object.entries(f.byCategory).map(([k, v]) => [k, v]),
    ),
    '',
    `CSP_Type on the ${csp} CSPs: ${Object.entries(f.cspTypes)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')}.`,
    '',
    'Pins use the brand palette and differ by shape (DESIGN-SPEC); the KML pin colours (Pin_Color_Name/Hex) are not used.',
    '',
    `**Need from BRAC:** does "${f.placemarks.toLocaleString('en-US')} branches" on home include the ${csp} CSPs (${(f.byType['branch'] ?? 0).toLocaleString('en-US')} without)? The pipeline keeps both counts.`,
    '',
  );

  // CDATA + spellings.
  L.push(
    '## Encoding and spellings',
    '',
    `Some values come wrapped in CDATA (${Object.entries(f.cdata)
      .map(([k, v]) => `${k}: ${v}`)
      .join(
        ', ',
      )}), mostly the Cox's Bazar district name (its apostrophe) and names with "&". The parser unwraps them; nothing is lost.`,
    '',
    `District spellings differ between the files; the KML spelling is kept as an alias slug: ${master.districts
      .filter((d) => d.aliases.length)
      .map((d) => `${d.aliases.join('/')} → ${d.slug}`)
      .join(', ')}.`,
    '',
    `${f.kmlPairsUnmatched} of the ${f.kmlPairs} distinct KML (District, Upazila) text pairs name no unit in upazila.json as written (AR-15 counted 173 of 537 with a stricter match). ${f.upazilaDisagree} offices carry KML upazila text that differs from the polygon they sit in (spelling or a real disagreement).`,
    '',
  );

  // District disagreements.
  const byPair = tally(f.districtDisagree, (o) => `${o.raw.district} → ${dName(o.districtId)}`);
  L.push(
    '## Offices whose KML district differs from the polygon district',
    '',
    `${f.districtDisagree.length} offices. Each point sits in a different district's polygon from the one its District text names.`,
    '',
    table(
      ['Office', 'Code', 'KML District / Upazila', 'Polygon district / upazila'],
      f.districtDisagree.map((o) => [
        o.nameEn,
        o.code,
        `${o.raw.district} / ${o.raw.upazila}`,
        `${dName(o.districtId)} / ${uName(o.upazilaId)}`,
      ]),
    ),
    '',
    `By pair: ${[...byPair.entries()].map(([k, v]) => `${k} (${v})`).join('; ')}.`,
    '',
    '**Need from BRAC:** for each row, is the point or the text right?',
    '',
    '## Upazilas with no office',
    '',
    table(
      ['GeoCode', 'Upazila', 'District'],
      master.upazilas
        .filter((u) => u.office_count === 0)
        .map((u) => [u.id, u.name.en, dName(u.district_id)]),
    ),
    '',
    '## Bangla admin names',
    '',
    `${master.upazilas.filter((u) => u.name.bn).length} of ${master.upazilas.length} upazila names and all ${master.districts.length} district names were mined from the address labels; the rest need BRAC. See [bangla-names.md](bangla-names.md).`,
  );
  return L.join('\n');
}

export function main(): PipelineOffice[] {
  const units = loadUpazilas();
  const joined = joinOffices(loadPlacemarks(), units);
  const master = readJson<AdminMaster>(OUT.adminMaster);
  const offices = toPipelineOffices(joined);
  const bytes = writeJson(OUT.offices, offices);
  writeText(REPORT.dataQuality, qualityReport(joined, master, assignIds(joined)));
  console.log(
    `kml-import: ${offices.length} offices → offices.json (${(bytes / 1024).toFixed(0)} KB, git-ignored); report → reports/data-quality.md`,
  );
  return offices;
}

if (isMain(import.meta.url)) main();
