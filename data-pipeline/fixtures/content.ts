// CSV sections → contract-shaped district content (DESIGN-SPEC / API-CONTRACT; CSV rows 1–12).
// Text is BRAC's, verbatim: every string taken from the CSV is checked to be a substring of
// its section, and every value that had to be derived (a split list, a level read from
// "উচ্চ ঝুঁকি", a phone in E.164) is recorded with how, for the fixtures report. Anything the
// CSV does not supply is null, never invented; English is null throughout (BRAC supplies no
// translations), except names that come from upazila.json or the KML.
import type { AdminDistrict, AdminMaster, AdminUpazila } from '../admin-master/build.ts';
import { CHOICES } from '../choices.ts';
import { bnToLatinDigits, nfc } from '../lib/text.ts';
import type { CsvSection } from './csv.ts';

export interface Derivation {
  section: number;
  field: string;
  value: unknown;
  how: string;
}

type LT = { bn: string; en: null };

/** Reads one section, checking that what it takes is really there. */
export class Source {
  readonly derived: Derivation[] = [];
  private readonly sections: Map<number, CsvSection>;
  constructor(sections: Map<number, CsvSection>) {
    this.sections = sections;
  }

  section(n: number): CsvSection {
    const s = this.sections.get(n);
    if (!s) throw new Error(`CSV section ${n} missing`);
    return s;
  }

  private readonly views = new Map<number, { nfc: string; at: number[] }>();

  /** The section in NFC plus, for each raw offset i, the NFC length of raw[0, i). */
  private view(n: number): { nfc: string; at: number[] } {
    let v = this.views.get(n);
    if (!v) {
      const raw = this.section(n).text;
      const at: number[] = [];
      for (let i = 0; i <= raw.length; i++) at.push(nfc(raw.slice(0, i)).length);
      v = { nfc: nfc(raw), at };
      this.views.set(n, v);
    }
    return v;
  }

  /**
   * A string from section n, returned in the CSV's own encoding (throws if the CSV does not
   * contain it). Parsing works on NFC lines (the CSV and the admin master encode ড়, য় and ো
   * differently), so the match is made in NFC and mapped back to the raw span: the output
   * is BRAC's text code point for code point.
   */
  take(n: number, text: string): string {
    const t = nfc(text.trim());
    const v = this.view(n);
    const a = t === '' ? -1 : v.nfc.indexOf(t);
    const i = v.at.indexOf(a);
    const j = v.at.lastIndexOf(a + t.length);
    if (a < 0 || i < 0 || j < i) throw new Error(`CSV section ${n} does not contain "${t}"`);
    return this.section(n).text.slice(i, j);
  }

  lt(n: number, text: string): LT {
    return { bn: this.take(n, text), en: null };
  }

  derive<T>(n: number, field: string, value: T, how: string): T {
    this.derived.push({ section: n, field, value, how });
    return value;
  }

  /** Lines after the section's heading (its first line). */
  body(n: number): string[] {
    return this.section(n).lines.slice(1);
  }
}

// ---- Small parsers ------------------------------------------------------------------------

/** "৫৫০+" → {550, plus}; "১২টি" → {12, exact}; "৩.৫ লাখ" → {350000, approx}; "৮২%" → 82. */
export function bnFigure(s: string): { value: number; qualifier: 'exact' | 'approx' | 'plus' } {
  const t = bnToLatinDigits(s.trim());
  const m = /^(প্রায়\s*)?([0-9]+(?:\.[0-9]+)?)\s*(লাখ|হাজার|কোটি)?\s*(টি|%)?\s*(\+)?$/u.exec(t);
  if (!m) throw new Error(`not a figure: "${s}"`);
  const scale = { লাখ: 100_000, হাজার: 1_000, কোটি: 10_000_000 }[m[3] ?? ''] ?? 1;
  const value = Math.round(Number(m[2]) * scale);
  // A figure with a unit word (৩.৫ লাখ) is rounded by construction, so it reads as approx.
  const qualifier = m[5]
    ? 'plus'
    : m[1] || (m[3] && CHOICES.unitFigureIsApprox)
      ? 'approx'
      : 'exact';
  return { value, qualifier };
}

/** "০১০০০-০০০০০১" → "+8801000000001" (Bangladesh numbers, E.164). */
export function bdPhone(s: string): string {
  const digits = bnToLatinDigits(s).replace(/[^0-9]/g, '');
  if (!/^0[1-9][0-9]{7,10}$/.test(digits)) throw new Error(`not a Bangladesh phone: "${s}"`);
  return `+880${digits.slice(1)}`;
}

/** "ক, খ ও গ" → [ক, খ, গ]. */
export function bnList(s: string): string[] {
  return s
    .split(/,\s*|\s+ও\s+/u)
    .map((x) => x.trim())
    .filter((x) => x !== '');
}

const LEVELS: [RegExp, number][] = [
  [/অত্যধিক|সর্বোচ্চ|চরম/u, 4],
  [/উচ্চ/u, 3],
  [/মাঝারি/u, 2],
  [/নিম্ন|কম/u, 1],
];
const HAZARD_TYPES: [RegExp, string][] = [
  [/ভাঙন/u, 'river_erosion'],
  [/আকস্মিক বন্যা|ঢল/u, 'flash_flood'],
  [/বন্যা/u, 'flood'],
  [/কালবৈশাখী|ঝড়/u, 'nor_wester_storm'],
  [/ঘূর্ণিঝড়/u, 'cyclone'],
  [/শৈত্যপ্রবাহ|শীত/u, 'cold_wave'],
  [/খরা/u, 'drought'],
  [/লবণাক্ত/u, 'salinity'],
  [/ভূমিধস/u, 'landslide'],
  [/বজ্রপাত/u, 'lightning'],
];
const INSTITUTION_CATEGORY: [RegExp, string][] = [
  [/উচ্চ শিক্ষা|বিশ্ববিদ্যালয়/u, 'higher_education'],
  [/মাধ্যমিক/u, 'secondary_education'],
  [/কারিগরি|টেকনিক্যাল|দক্ষতা/u, 'technical'],
  [/স্বাস্থ্য|হাসপাতাল/u, 'health'],
  [/সরকারি দপ্তর|প্রশাসন/u, 'government'],
];
const CONTACT_TYPE: [RegExp, string][] = [
  [/হাসপাতাল/u, 'hospital'],
  [/থানা|পুলিশ/u, 'police'],
  [/ফায়ার/u, 'fire'],
];
const pick = (table: [RegExp, string][], s: string, fallback: string) =>
  table.find(([re]) => re.test(s))?.[1] ?? fallback;

// ---- Context --------------------------------------------------------------------------------

export interface DistrictContext {
  district: AdminDistrict;
  upazilas: AdminUpazila[];
  master: AdminMaster;
  /** Contract Metric.as_of for the CSV's figures (the month BRAC sent the file). */
  asOf: string;
}

const same = (a: string | null, b: string) => a !== null && nfc(a) === nfc(b);

/** Upazilas of the district whose Bangla name (or its stem before a case ending) is in `text`. */
function upazilasIn(ctx: DistrictContext, text: string): AdminUpazila[] {
  const t = nfc(text);
  return ctx.upazilas.filter((u) => u.name.bn !== null && t.includes(nfc(u.name.bn)));
}

// ---- Sections ---------------------------------------------------------------------------------

/** CSV 1: the identity line under the district name. */
export function tagline(src: Source): LT {
  const [, line] = src.section(1).lines;
  if (!line) throw new Error('CSV 1 has no tagline');
  return src.lt(1, line);
}

/** CSV 2: the introduction, its rivers. */
export function intro(src: Source) {
  const body = src.body(2).find((l) => !l.startsWith('('));
  if (!body) throw new Error('CSV 2 has no body');
  const m = /([^।]+)—[^।]*নদী/u.exec(body);
  const rivers = m?.[1]
    ? src.derive(
        2,
        'intro.rivers',
        bnList(m[1].trim()).map((r) => src.lt(2, r)),
        'split from the river list before "—এই ছয়টি প্রধান নদীর"',
      )
    : null;
  return { body: src.lt(2, body), rivers };
}

/** CSV 3: BRAC at a glance (label line, value line pairs). */
export function glance(src: Source, ctx: DistrictContext) {
  const lines = src.body(3);
  const value = (label: string) => {
    const i = lines.findIndex((l) => l === label);
    const v = lines[i + 1];
    if (i < 0 || v === undefined) throw new Error(`CSV 3 has no "${label}"`);
    return src.take(3, v);
  };
  const metric = (label: string) => {
    const f = bnFigure(value(label));
    return {
      ...src.derive(3, label, f, `read from "${value(label)}"`),
      as_of: ctx.asOf,
      source: 'BRAC demo CSV, row 3',
    };
  };
  return {
    staff_total: metric('মোট ব্র্যাককর্মী'),
    programme_count: metric('চলমান কর্মসূচি'),
    participant_total: metric('মোট অংশগ্রহণকারী'),
    participant_gender: {
      female_pct: bnFigure(value('নারী')).value,
      male_pct: bnFigure(value('পুরুষ')).value,
      other_pct: null,
    },
  };
}

/** CSV 4: the one office the CSV describes (name over address, then a phone line). */
export function csvOffice(src: Source): { name: string; address: string; phone: string | null } {
  const lines = src.body(4);
  const i = lines.findIndex((l) => /হোল্ডিং|গ্রাম:/u.test(l));
  const name = lines[i - 1];
  const address = lines[i];
  if (i < 1 || !name || !address) throw new Error('CSV 4 has no office address');
  const phoneLine = lines.find((l) => l.startsWith('ফোন')) ?? '';
  const phone = phoneLine.replace(/^ফোন\s*:\s*/u, '').trim();
  return { name: src.take(4, name), address: src.take(4, address), phone: phone || null };
}

/** CSV 5: programmes (name line + "a • b • c" line) and the annual reports. */
export function programmesAndReports(src: Source) {
  const lines = src.body(5).filter((l) => l !== ':');
  const programmes: { name: LT; subs: LT[] }[] = [];
  let i = 0;
  while (
    i < lines.length &&
    !/^\.{3,}$/.test(lines[i] as string) &&
    !/প্রতিবেদন/u.test(lines[i] as string)
  ) {
    const name = lines[i] as string;
    const subs = lines[i + 1];
    programmes.push({
      name: src.lt(5, name),
      subs: subs
        ? src.derive(
            5,
            `programmes[${programmes.length}].sub_programmes`,
            subs.split('•').map((s) => src.lt(5, s)),
            `split "${subs}" at "•"`,
          )
        : [],
    });
    i += 2;
  }
  const reports: { title: LT; year: number; scope: 'district' | 'division' }[] = [];
  let scope: 'district' | 'division' = 'division';
  for (const l of lines.slice(i)) {
    if (/জেলা ভিত্তিক/u.test(l)) scope = 'district';
    const m = /^(.*?)\s*\(PDF\)$/u.exec(l);
    if (!m?.[1]) continue;
    const year = Number(bnToLatinDigits(/[০-৯]{4}/u.exec(m[1])?.[0] ?? 'x'));
    if (!Number.isInteger(year)) throw new Error(`no year in "${l}"`);
    const s = /বিভাগীয়/u.test(m[1]) ? 'division' : scope;
    reports.push({ title: src.lt(5, m[1]), year, scope: s });
  }
  return { programmes, reports };
}

/** CSV 6: the award winner (year line, name, "(ছবি)", designation line, tenure). */
export function award(src: Source, ctx: DistrictContext) {
  const lines = src.body(6);
  const yearLine = lines.find((l) => /পুরস্কার\s+[০-৯]{4}$/u.test(l));
  if (!yearLine) throw new Error('CSV 6 has no award year');
  const year = Number(bnToLatinDigits(yearLine.slice(-4)));
  const after = lines.slice(lines.indexOf(yearLine) + 1).filter((l) => !/^\(.*\)$/.test(l));
  const [name, role, tenureLine] = after;
  if (!name || !role || !tenureLine) throw new Error('CSV 6 is not name / role / tenure');
  // "এলাকা ব্যবস্থাপক, মাইক্রোফাইন্যান্স (দাবি) সারিয়াকান্দি, বগুড়া"
  const m = /^(.+?),\s*(.+?\))\s+(.+?),\s*(.+)$/u.exec(role);
  if (!m?.[1] || !m[2] || !m[3] || !m[4]) throw new Error(`CSV 6 role line: "${role}"`);
  const district = ctx.master.districts.find((d) => same(d.name.bn, m[4] as string));
  if (!district) throw new Error(`CSV 6 posting district "${m[4]}" unknown`);
  const upazila = ctx.master.upazilas.find(
    (u) => u.district_id === district.id && same(u.name.bn, m[3] as string),
  );
  const tenure = /([০-৯]+)\s*বছর/u.exec(tenureLine)?.[1];
  if (!tenure) throw new Error(`CSV 6 tenure: "${tenureLine}"`);
  src.derive(6, 'posting', { upazila: m[3], district: m[4] }, `looked up in the admin master`);
  return {
    year,
    name: src.lt(6, name),
    designation: src.lt(6, m[1]),
    programme: src.lt(6, m[2]),
    posting: { upazila_id: upazila?.id ?? null, district_id: district.id },
    tenure_years: Number(bnToLatinDigits(tenure)),
  };
}

/** CSV 7: hazards ("name (level—qualifier)") and the narrative. */
export function risk(src: Source, ctx: DistrictContext) {
  const lines = src.body(7);
  const hazardLines = lines.filter((l) => /\(.+\)$/u.test(l));
  const narrative = lines.filter((l) => !hazardLines.includes(l)).join(' ');
  const sentences = narrative.split('।');
  const hazards = hazardLines.map((l, i) => {
    const m = /^(.+?)\s*\((.+)\)$/u.exec(l);
    const name = m?.[1] ?? '';
    const [levelText = '', qualifier] = (m?.[2] ?? '').split('—');
    const level = LEVELS.find(([re]) => re.test(levelText))?.[1];
    if (!level) throw new Error(`CSV 7 level "${levelText}"`);
    const type = pick(HAZARD_TYPES, name, 'other');
    // Upazilas the narrative names for this hazard ("পদ্মার ভাঙনে গোয়ালন্দ ও পাংশার …").
    const stem = type === 'river_erosion' ? 'ভাঙ' : null;
    const sentence = stem ? sentences.find((s) => s.includes(stem)) : undefined;
    const affected = sentence ? upazilasIn(ctx, sentence).map((u) => u.id) : [];
    src.derive(
      7,
      `hazards[${i}]`,
      { type, level },
      `type from "${name}", level from "${levelText}"`,
    );
    if (affected.length) {
      src.derive(
        7,
        `hazards[${i}].affected_upazila_ids`,
        affected,
        'upazilas named in the narrative',
      );
    }
    return {
      type,
      name: src.lt(7, name),
      qualifier: qualifier ? src.lt(7, qualifier) : null,
      level,
      months: null,
      affected_upazila_ids: affected.length ? affected : null,
      verified: true,
      source: 'BRAC demo CSV, row 7',
    };
  });
  return {
    narrative: src.lt(7, narrative),
    hazards: hazards.sort((a, b) => b.level - a.level),
  };
}

/** CSV 8: institutions (name, type label, description, "(ছবি)"). */
export function institutions(src: Source) {
  const lines = src.body(8);
  const out: { name: LT; category: string; type_label: LT; description: LT }[] = [];
  for (let i = 0; i + 2 < lines.length;) {
    const [name, typeLabel, description] = lines.slice(i, i + 3) as [string, string, string];
    out.push({
      name: src.lt(8, name),
      category: src.derive(
        8,
        `institutions[${out.length}].category`,
        pick(INSTITUTION_CATEGORY, typeLabel, 'other'),
        `from "${typeLabel}"`,
      ),
      type_label: src.lt(8, typeLabel),
      description: src.lt(8, description),
    });
    i += 3;
    if (lines[i] === '(ছবি)') i++;
  }
  return out;
}

/** CSV 9: initiatives (theme line, description line). */
export function initiatives(src: Source) {
  const lines = src.body(9);
  const out: { theme: LT; description: LT }[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    out.push({
      theme: src.lt(9, lines[i] as string),
      description: src.lt(9, lines[i + 1] as string),
    });
  }
  return out;
}

/** CSV 10: "প্রায় ৪৫টি এনজিও" and the list of names. */
export function ngos(src: Source, ctx: DistrictContext) {
  const lines = src.body(10);
  const countLine = lines.find((l) => /এনজিও/u.test(l)) ?? '';
  const fig = /(প্রায়\s*)?[০-৯]+টি/u.exec(countLine)?.[0];
  if (!fig) throw new Error('CSV 10 has no NGO count');
  const listLine = lines.find((l) => l !== countLine) ?? '';
  return {
    active_count: {
      ...src.derive(10, 'active_count', bnFigure(fig), `read from "${fig}"`),
      as_of: ctx.asOf,
      source: 'BRAC demo CSV, row 10',
    },
    organisations: src
      .derive(10, 'organisations', listLine.split(/,\s*/u), 'split the list at commas')
      .map((n) => ({ name: src.lt(10, n), work_areas: null, focus_upazila_ids: null, url: null })),
  };
}

/** CSV 11: routes, accommodation, emergency contacts. */
export function beforeYouGo(src: Source, ctx: DistrictContext) {
  const lines = src.body(11);
  const routes = [];
  const rail = lines.find((l) => l.startsWith('রেলপথ'));
  if (rail) {
    const m = /রেলপথ:\s*(.+?)-(.+?)\s+রুটে\s+(.+?)\s+চলাচল/u.exec(rail);
    if (!m?.[1] || !m[2] || !m[3]) throw new Error(`CSV 11 rail: "${rail}"`);
    const names = bnList(m[3]);
    const last = names[names.length - 1] ?? '';
    const suffix = / এক্সপ্রেস$/u.test(last) ? ' এক্সপ্রেস' : '';
    const operators = names.map((n) => (n.endsWith(suffix) ? n : n + suffix));
    src.derive(
      11,
      'routes.rail.operators',
      operators,
      `split "${m[3]}", the shared "এক্সপ্রেস" added to each`,
    );
    routes.push({
      mode: 'rail',
      operators: operators.map((o) => ({ bn: o, en: null })),
      stops: [
        { name: src.lt(11, m[1]), leg_to_next: 'train', leg_note: null },
        { name: src.lt(11, m[2]), leg_to_next: null, leg_note: null },
      ],
      journey_hours: null,
    });
  }
  const road = lines.find((l) => l.startsWith('সড়কপথ'));
  if (road) {
    const m = /সড়কপথ:\s*(.+?)\s+থেকে\s+(.+?)\s+হয়ে.*?\((.+)\)/u.exec(road);
    if (!m?.[1] || !m[2] || !m[3]) throw new Error(`CSV 11 road: "${road}"`);
    const via = m[2].split('-').map((s) => s.trim());
    const dest = ctx.district.name.bn as string;
    // Paturia–Daulatdia is the Padma ferry crossing: the one leg the CSV implies, not states.
    const stops = [m[1], ...via, dest].map((name, i, all) => ({
      name: i === all.length - 1 ? { bn: name, en: null } : src.lt(11, name),
      leg_to_next:
        i === all.length - 1 ? null : i === 1 && via.length === 2 ? CHOICES.crossingLeg : 'bus',
      leg_note: null,
    }));
    src.derive(
      11,
      'routes.road.stops',
      stops.map((s) => `${s.name.bn}→${s.leg_to_next ?? ''}`),
      `stops from "X থেকে A-B হয়ে", the A-B leg as the ${CHOICES.crossingLeg} crossing (confirm with BRAC), destination = the district`,
    );
    routes.push({
      mode: 'road',
      operators: src
        .derive(11, 'routes.road.operators', bnList(m[3]), 'the bus companies in brackets')
        .map((o) => src.lt(11, o)),
      stops,
      journey_hours: null,
    });
  }
  const accommodation: {
    name: LT;
    ownership: string;
    phone: null;
    location: null;
    policy_note: null;
  }[] = [];
  // The sentence line, not the heading "আবাসন ও গেস্টহাউস".
  const stay = lines.find((l) => /সরকারিভাবে/u.test(l)) ?? '';
  for (const sentence of stay
    .split('।')
    .map((s) => s.trim())
    .filter(Boolean)) {
    const priv = /^(.+?)\s+বেসরকারিভাবে/u.exec(sentence);
    const gov = /সরকারিভাবে\s+(.+?)\s+প্রযোজ্য/u.exec(sentence);
    if (priv?.[1])
      accommodation.push({
        name: src.lt(11, priv[1]),
        ownership: 'private',
        phone: null,
        location: null,
        policy_note: null,
      });
    else if (gov?.[1]) {
      for (const n of gov[1].split(/\s+ও\s+/u)) {
        accommodation.push({
          name: src.lt(11, n),
          ownership: 'government',
          phone: null,
          location: null,
          policy_note: null,
        });
      }
    }
  }
  src.derive(
    11,
    'accommodation',
    accommodation.map((a) => `${a.name.bn}: ${a.ownership}`),
    'ownership from বেসরকারিভাবে / সরকারিভাবে',
  );
  const contacts = lines
    .filter((l) => /:\s*[০-৯][০-৯-]+$/u.test(l))
    .map((l) => {
      const [label = '', number = ''] = l.split(/\s*:\s*/u);
      return {
        label: src.lt(11, label),
        type: pick(CONTACT_TYPE, label, 'other'),
        phone: src.derive(11, `contacts.${label}`, bdPhone(number), `E.164 from "${number}"`),
        location: null,
      };
    });
  return { routes, accommodation, contacts };
}

/** CSV 12: places (name, description, optional "(ছবি)") and foods. */
export function placesAndFoods(src: Source, ctx: DistrictContext) {
  const lines = src.body(12);
  const iPlaces = lines.indexOf('দর্শনীয় স্থান');
  const iFoods = lines.findIndex((l) => /স্থানীয় খাবার/u.test(l));
  if (iPlaces < 0 || iFoods < 0) throw new Error('CSV 12 has no places or foods heading');
  const placeLines = lines.slice(iPlaces + 1, iFoods).filter((l) => l !== '(ছবি)');
  const town = nfc(`${ctx.district.name.bn} শহর`);
  const sadar = ctx.upazilas.find((u) => /Sadar/.test(u.name.en));
  const places = [];
  for (let i = 0; i + 1 < placeLines.length; i += 2) {
    const name = placeLines[i] as string;
    const line = placeLines[i + 1] as string;
    const paren = /^(.+?)\s*\((.+)\)\s*।?$/u.exec(line);
    let locality: string;
    let caption: LT;
    if (paren?.[1] && paren[2]) {
      locality = paren[1];
      caption = {
        bn: src.derive(
          12,
          `places[${places.length}].caption`,
          `${src.take(12, paren[2])}।`,
          'the bracketed text, with the full stop moved inside',
        ),
        en: null,
      };
    } else {
      caption = src.lt(12, line);
      const up = upazilasIn(ctx, line)[0];
      locality = line.startsWith(town) ? town : up?.name.bn ? nfc(up.name.bn) : '';
      src.derive(
        12,
        `places[${places.length}].locality`,
        locality,
        'the town or upazila the line names',
      );
    }
    const up = locality === town ? sadar : upazilasIn(ctx, locality)[0];
    if (!up) throw new Error(`CSV 12: no upazila for "${locality}"`);
    places.push({
      name: src.lt(12, name),
      locality: src.lt(12, locality),
      upazila_id: src.derive(
        12,
        `places[${places.length}].upazila_id`,
        up.id,
        `from "${locality}"`,
      ),
      caption,
    });
  }
  const foodLines = lines.slice(iFoods + 1).filter((l) => l !== '(ছবি)');
  const foods = [];
  for (let i = 0; i + 2 < foodLines.length; i += 3) {
    const where = (foodLines[i + 2] as string).replace(/^কোথায় পাওয়া যাবে:\s*/u, '');
    foods.push({
      name: src.lt(12, foodLines[i] as string),
      description: src.lt(12, foodLines[i + 1] as string),
      where_to_find: src.lt(12, where),
    });
  }
  return { places, foods };
}
