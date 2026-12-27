// Turns the approved design's data (design-options-v3/shared: BRAC's service-points workbook,
// Rajbari text word for word, the Tangail draft, landscape lists, clues) into the API fixtures
// in mocks/fixtures/atlas/. Run: node data-pipeline/atlas/from-design.mjs <design folder>
// Sources of every fact: docs/handoff/SOURCES.md.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { areaNames } from './area-names.mjs';

const design = process.argv[2] ?? '../design-options-v3';
const window = {};
for (const f of ['data.js', 'photos.js', 'content.js'])
  new Function(
    'window',
    'DATA',
    'PHOTOS',
    'CONTENT',
    readFileSync(join(design, 'shared', f), 'utf8'),
  )(window, window.DATA, window.PHOTOS);
const { DATA: D, PHOTOS, CONTENT } = window;
const now = '2026-12-24T00:00:00+06:00';
const out = 'mocks/fixtures/atlas';
mkdirSync(`${out}/guides`, { recursive: true });
const save = (f, v) =>
  writeFileSync(
    `${out}/${f}`,
    JSON.stringify(v, null, f.includes('points') || f === 'atlas.json' ? 0 : 1) + '\n',
  );

const used = new Set();
const photo = (id) => {
  const p = id && PHOTOS[id];
  if (!p) return null;
  used.add(id);
  return {
    src: `/photos/${id}`,
    width: p.w,
    height: p.h,
    credit: `${p.by}, ${p.lic}`,
    sample: true,
  };
};
const PICTURE = { 82: 'hero_82', 93: 'hero_93', 90: 'clue_haor', '01': 'clue_shat' };
const TYPES = [
  ['mf', 'মাইক্রোফাইন্যান্স শাখা'],
  ['ro', 'রিজিওনাল ও বিভাগীয় অফিস'],
  ['csp', 'কাস্টমার সার্ভিস পয়েন্ট'],
  ['bank', 'ব্র্যাক ব্যাংক'],
  ['health', 'স্বাস্থ্যকেন্দ্র'],
  ['edu', 'শিক্ষাকেন্দ্র'],
  ['legal', 'আইনি সহায়তা'],
  ['mig', 'মাইগ্রেশন সেবা'],
  ['aarong', 'আড়ং'],
  ['blc', 'বিএলসি'],
  ['aaf', 'আয়েশা আবেদ ফাউন্ডেশন'],
  ['bcdm', 'বিসিডিএম'],
  ['other', 'অন্যান্য'],
];
// The source lists some thanas twice: three counts corrected (see SOURCES.md).
const UPZ = { Cumilla: 17, Narayanganj: 5, Mymensingh: 13 };
// v3 left the count out for the metropolitan districts; Mymensingh was corrected instead.
const upazilas = (d) => UPZ[d.name.en] ?? (d.upazila_count || null);

const count = {};
D.points.forEach((p) => {
  count[p[3]] = (count[p[3]] ?? 0) + 1;
});
save('atlas.json', {
  updated_at: now,
  service_point_total: D.points.length,
  point_types: TYPES.map(([id, name]) => ({ id, name, count: count[id] ?? 0 })),
  divisions: D.divisions.map((d) => ({ id: d.id, name: d.name.bn, district_ids: d.district_ids })),
  districts: D.districts.map((d) => ({
    id: d.id,
    slug: d.slug,
    name: d.name.bn,
    name_en: d.name.en,
    division_id: d.division_id,
    outline: d.path,
    label: d.label,
    mark: d.mark,
    neighbours: d.neighbours,
    upazila_count: upazilas(d),
    point_total: d.total,
    points_by_type: d.counts,
    picture: photo(PICTURE[d.id]),
    has_guide: !!CONTENT.district[d.id],
  })),
  landscapes: CONTENT.lands.map((l) => ({
    id: l.id,
    name: l.name,
    text: l.text,
    source: l.src,
    district_ids: l.ids,
    photo: photo(l.photo),
  })),
});
const POSITION = ['exact', 'approximate', 'unknown'];
// Twelve approximate positions fall outside the district the office is listed in (three Dhaka bank
// branches stand in Chattogram). A light there would be wrong, so they count as unknown until BRAC
// confirms the district or the place. Two kilometres of grace for rounding at the border.
const GRACE = 2 / 0.489;
const outlines = new Map(
  D.districts.map((d) => {
    const rings = [];
    let [x, y, cmd] = [0, 0, ''];
    const t = d.path.match(/[a-zA-Z]|-?\d*\.?\d+/g);
    for (let i = 0; i < t.length;) {
      if (/[a-zA-Z]/.test(t[i])) cmd = t[i++];
      else {
        const [a, b] = [Number(t[i++]), Number(t[i++])];
        [x, y] = cmd === 'l' ? [x + a, y + b] : [a, b];
        if (cmd === 'M') rings.push([[x, y]]);
        else rings[rings.length - 1].push([x, y]);
      }
    }
    return [d.id, rings];
  }),
);
function outside(id, x, y) {
  let inside = false;
  let gap = Infinity;
  for (const r of outlines.get(id))
    r.forEach((q, i) => {
      const p = r[i ? i - 1 : r.length - 1];
      if (q[1] > y !== p[1] > y && x < ((p[0] - q[0]) * (y - q[1])) / (p[1] - q[1]) + q[0])
        inside = !inside;
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const L = dx * dx + dy * dy;
      const k = L ? Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / L)) : 0;
      gap = Math.min(gap, Math.hypot(x - p[0] - k * dx, y - p[1] - k * dy));
    });
  return !inside && gap > GRACE;
}
const area = areaNames(JSON.parse(readFileSync('mocks/fixtures/admin-areas.json', 'utf8')));
const position = (p) => {
  const said = POSITION[p[9]];
  if (said !== 'approximate' || !outside(p[4], p[5], p[6])) return said;
  console.log('outside its district, now unknown:', p[2], p[4]);
  return 'unknown';
};
save(
  'service-points.json',
  D.points.map((p) => ({
    id: String(p[0]),
    code: p[1] || null,
    name: p[2],
    type: p[3],
    kind: p[11],
    district_id: p[4],
    upazila: p[10],
    area: area(p[4], p[10]),
    // One office has a colleague's mobile number typed into its address; it stays out of the app.
    address: D.addr[p[0]]?.replace(/,?\s*Phone-?\s*\d+/i, '') || null,
    lat: p[7],
    lon: p[8],
    x: p[5],
    y: p[6],
    position: position(p),
  })),
);

// Rajbari word for word: the design had changed three labels and put "~" before a figure.
const WORDS = {
  অংশগ্রহণকারী: 'মোট অংশগ্রহণকারী',
  'অংশগ্রহণকারী নারী': 'নারী',
  'অংশগ্রহণকারী পুরুষ': 'পুরুষ',
};
const asBrac = (label, value) => ({ label: WORDS[label] ?? label, value: value.replace(/^~/, '') });
for (const c of Object.values(CONTENT.district)) {
  save(`guides/${c.id}.json`, {
    district_id: c.id,
    updated_at: now,
    draft: c.draft,
    line: c.line,
    intro: c.intro,
    portal_url: c.portal ?? null,
    rivers: c.rivers,
    glance:
      c.glance?.map(([label, value]) =>
        c.id === '82' ? asBrac(label, value) : { label, value },
      ) ?? null,
    glance_note: c.glanceAsOf ?? null,
    programmes: c.programmes.map((p) => ({ name: p.name, text: p.text ?? null })),
    // The design's sentence was wrong Bangla and spoke of BRAC as an outsider.
    programmes_note:
      c.programmesNote?.replace(
        'ব্র্যাক এখনো ২টি কর্মসূচির বিবরণ দিয়েছে।',
        'এখন ২টি কর্মসূচির বিবরণ আছে।',
      ) ?? null,
    reports: c.reports.map((title) => ({ title, url: null })),
    award: c.award
      ? { name: c.award.name, role: c.award.role, year: 2026, years_at_brac: 22 }
      : null,
    risk: {
      text: c.riskText,
      hazards: c.risks.map((r) => ({
        name: r.name,
        note: r.note || null,
        level: r.level ?? null,
        upazila_ids: r.upz,
      })),
    },
    institutions: c.institutions.map((i) => ({
      name: i.name,
      kind: String(i.type).replace(' • ', ', '),
      text: i.text || null,
      photo: photo(i.photo),
    })),
    initiatives: c.initiatives?.map((i) => ({ name: i.name, text: i.text })) ?? null,
    ngo_note: c.ngoCount ?? null,
    ngos: c.ngos,
    routes: c.routes.map((r) => ({
      mode: r.mode,
      stops: r.stops,
      operators: r.by ?? [],
      note: r.note ?? null,
    })),
    stay: (c.stay ?? []).map((s) => ({
      name: s.name,
      owner: s.own === 'সরকারি' ? 'government' : 'private',
    })),
    // Local numbers wait until someone has checked them: a wrong emergency number is worse than none.
    contacts: [
      { label: 'জাতীয় জরুরি সেবা', type: 'police', phone: '999' },
      { label: 'ফায়ার সার্ভিস হটলাইন', type: 'fire', phone: '102' },
    ],
    contacts_note:
      c.contactsNote ?? 'সদর হাসপাতাল, থানা ও ফায়ার স্টেশনের নম্বর যাচাই হয়নি। তথ্য আসছে।',
    places: c.places.map((p) => ({
      name: p.name,
      where: p.where,
      text: p.text,
      upazila_id: p.upz ?? null,
      photo: photo(p.photo),
    })),
    foods: c.foods.map((f) => ({
      name: f.name,
      text: f.text,
      where: f.where || null,
      photo: photo(f.photo),
    })),
  });
}
// The clue that names the rivers goes first: only one district has all of them, while "the Jamuna to
// the east, Chalan Beel to the west" is as true of Sirajganj as of Bogura. Rangamati's first clue
// (Mizoram and Tripura as neighbours) already fits one district only.
const fair = (q) => (q.id === '84' ? q.clues : [q.clues[1], q.clues[0], ...q.clues.slice(2)]);
save(
  'clues.json',
  CONTENT.quiz.map((q) => ({ district_id: q.id, clues: fair(q), fact: q.fact })),
);
for (const id of used)
  for (const size of ['-600', ''])
    copyFileSync(
      join(design, 'shared/photos', `${id}${size}.webp`),
      `public/photos/${id}${size}.webp`,
    );
console.log(
  'photos',
  used.size,
  'points',
  D.points.length,
  'metro without a count',
  D.districts.filter((d) => !upazilas(d)).map((d) => d.name.en),
);
