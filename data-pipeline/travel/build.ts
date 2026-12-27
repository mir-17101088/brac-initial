// Builds the public map files from the OpenStreetMap extracts (fetch.mjs):
//   public/geo/travel.json   roads, railways, launch routes, stations, district towns (routing + drawing)
//   public/geo/water.json    the big rivers, for the country view
//   public/geo/base.json     all wider rivers, lakes and forests, loaded when the map is close
// Run: node data-pipeline/travel/build.ts      Data © OpenStreetMap contributors, ODbL 1.0.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { area, encode, km, project, simplify, Q, type P, type Projection } from './geom.ts';
import {
  bridge,
  buildGraph,
  components,
  contract,
  path,
  type Edge,
  type Graph,
  type LatLon,
  type Way,
} from './graph.ts';

interface Osm {
  type: 'way' | 'node' | 'relation';
  id: number;
  lat: number;
  lon: number;
  geometry: LatLon[];
  members?: { type: string; role: string; geometry?: LatLon[] }[];
  tags: Record<string, string>;
}
const osm = (n: string) =>
  (JSON.parse(readFileSync(`.cache/osm/${n}.json`, 'utf8')) as { elements: Osm[] }).elements;
const { projection: pr } = JSON.parse(readFileSync('mocks/fixtures/geo/national.json', 'utf8')) as {
  projection: Projection;
};
const at = (p: LatLon) => project(pr, p.lon, p.lat);
const { districts } = JSON.parse(readFileSync('mocks/fixtures/admin-areas.json', 'utf8')) as {
  districts: { id: string; name: { bn: string; en: string } }[];
};
const log = (...a: unknown[]) => console.log(...a);
const sum = (e: Edge[]) => Math.round(e.reduce((s, x) => s + x.km, 0));

/* ---------- district towns ---------- */
const norm = (s = '') =>
  s
    .normalize('NFC')
    .replace(/\u09dc|\u09a1\u09bc/g, '\u09a1\u09bc')
    .replace(/\u09df|\u09af\u09bc/g, '\u09af\u09bc')
    .replace(/\u09c0/g, '\u09bf')
    .replace(/\u09c2/g, '\u09c1')
    .trim();
const places = osm('places');
const towns = districts.map((d) => {
  const hits = places.filter(
    (p) =>
      [p.tags.name, p.tags['name:bn']].some((n) => norm(n) === norm(d.name.bn)) ||
      p.tags['name:en']?.toLowerCase() === d.name.en.toLowerCase(),
  );
  const best = hits.sort(
    (a, b) => Number(b.tags.place === 'city') - Number(a.tags.place === 'city'),
  )[0];
  if (!best) throw new Error(`No town found for ${d.name.en}`);
  return { id: d.id, lat: best.lat, lon: best.lon, p: at(best) };
});

/* ---------- roads ---------- */
const UNIT = 0.489;
const CLS: Record<string, number> = { motorway: 0, trunk: 1, primary: 2, secondary: 3 };
const FERRY = 4;
const LINK = 5;
const roadWays: Way[] = osm('roads').map((w) => ({ pts: w.geometry, cls: CLS[w.tags.highway!]! }));
let road = buildGraph(roadWays, pr, 0.16);
// First the short gaps, so that a missing bridge approach isn't replaced by a ferry detour.
road = bridge(road, { minKm: 12, gapKm: 0.7, unitKm: UNIT, cls: LINK, drop: false, log });
const usedNodes = (g: Graph) => [...new Set(g.edges.flatMap((e) => [e.a, e.b]))];
const nearest = (g: Graph, p: P, ok: (n: number) => boolean = () => true) => {
  let best: [number, number] = [Infinity, -1];
  for (const n of usedNodes(g)) {
    const d = Math.hypot(g.nodes[n]![0] - p[0], g.nodes[n]![1] - p[1]);
    if (d < best[0] && ok(n)) best = [d, n];
  }
  return best;
};
// Vehicle ferries that carry a main road over a river (OSM way ids; the services are run by BIWTC or the roads department).
const FERRIES: Record<number, string> = {
  28912014: 'দৌলতদিয়া–পাটুরিয়া',
  161137029: 'চাঁদপুর–শরীয়তপুর',
  331456138: 'বাইনচটকি–বড়ইতলা',
  331456139: 'আমতলী–পুরাকাটা',
  405440947: 'লাহারহাট–ভেদুরিয়া',
  469292484: 'ভোলা–লক্ষ্মীপুর',
  913478595: 'আরিচা–কাজিরহাট',
  468641436: 'বিশনন্দী–কড়ইকান্দি',
};
const ferryNames: string[] = [];
for (const f of osm('ferry')) {
  const name = f.type === 'way' ? FERRIES[f.id] : undefined;
  if (!name) continue;
  const pts = f.geometry.map(at);
  const a = nearest(road, pts[0]!);
  const b = nearest(road, pts[pts.length - 1]!);
  const len = f.geometry.slice(1).reduce((s, q, i) => s + km(f.geometry[i]!, q), 0);
  log(
    'ferry',
    name,
    `${len.toFixed(1)} km, ends`,
    (a[0] * 0.49).toFixed(1),
    (b[0] * 0.49).toFixed(1),
    'km from a main road',
  );
  road.edges.push({
    a: a[1],
    b: b[1],
    cls: FERRY + ferryNames.length * 10,
    km: len,
    pts: [road.nodes[a[1]]!, ...pts, road.nodes[b[1]]!],
  });
  ferryNames.push(name);
}
road = bridge(road, { minKm: 12, gapKm: 3.5, unitKm: UNIT, cls: LINK, drop: true, log });
{
  const c = components(road);
  road.edges = road.edges.filter((e) => c.of.get(e.a) === 0);
  road = contract(road);
}
log(
  'roads',
  usedNodes(road).length,
  'junctions',
  road.edges.length,
  'links',
  sum(road.edges),
  'km',
);

/* ---------- railways ---------- */
const railEls = osm('rail');
const GAUGE: Record<string, number> = { '1000': 1, '1676': 2, '1000;1676': 3, '1676;1000': 3 };
const railWays: Way[] = railEls
  .filter(
    (e) =>
      e.type === 'way' && !['industrial', 'passing_loop', 'military'].includes(e.tags.usage ?? ''),
  )
  .map((w) => ({ pts: w.geometry, cls: GAUGE[w.tags.gauge ?? ''] ?? 0 }));
let rail = bridge(buildGraph(railWays, pr, 0.12), {
  minKm: 12,
  gapKm: 1.5,
  unitKm: UNIT,
  cls: 3,
  drop: false,
  log,
});
const bangla = /[\u0980-\u09ff]/;
const STATION_WORDS = new RegExp(
  '(রেলওয়ে|রেলওয়ে|রেল)?\\s*(স্টেশন|ষ্টেশন)|জংশন|জাংশন|Railway Station|Train Station|Rail Station|Station|Junction|Jn\\.?'.normalize(
    'NFC',
  ),
  'g',
);
const stationName = (t: Record<string, string>) => {
  const raw =
    [t['name:bn'], t.name].find((n) => n && bangla.test(n)) ?? t['name:en'] ?? t.name ?? '';
  return raw.normalize('NFC').replace(STATION_WORDS, ' ').replace(/\s+/g, ' ').trim();
};
interface Station {
  name: string;
  p: P;
  node: number;
}
const stations: Station[] = [];
for (const s of railEls.filter((e) => e.type === 'node' && e.tags.name)) {
  const p = at(s);
  // Closest spot on each track, between its points too: long straights have few points.
  const near = rail.edges
    .map((e, i) => {
      let d = Infinity;
      let k = 0;
      let on: P = p;
      for (let j = 1; j < e.pts.length; j++) {
        const [ax, ay] = e.pts[j - 1]!;
        const dx = e.pts[j]![0] - ax;
        const dy = e.pts[j]![1] - ay;
        const f = Math.max(
          0,
          Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1)),
        );
        const x = Math.hypot(ax + f * dx - p[0], ay + f * dy - p[1]);
        if (x < d) {
          d = x;
          k = j;
          on = [ax + f * dx, ay + f * dy];
        }
      }
      return { i, d, k, on };
    })
    .filter((x) => x.d < 0.6)
    .sort((a, b) => a.d - b.d);
  if (!near.length) continue;
  const node = rail.nodes.length;
  rail.nodes.push(p);
  const drop = new Set<number>();
  for (const { i, d, k, on } of near) {
    if (d > near[0]!.d + 0.2) continue;
    const e = { ...rail.edges[i]!, pts: rail.edges[i]!.pts.slice() };
    e.pts.splice(k, 0, on);
    drop.add(i);
    const cut = (from: number, to: number, a: number, b: number) => {
      const pts = e.pts.slice(from, to + 1);
      if (pts.length < 2) return;
      let part = 0;
      let all = 0;
      for (let j = 1; j < e.pts.length; j++) {
        const L = Math.hypot(e.pts[j]![0] - e.pts[j - 1]![0], e.pts[j]![1] - e.pts[j - 1]![1]);
        all += L;
        if (j > from && j <= to) part += L;
      }
      rail.edges.push({ a, b, cls: e.cls, km: (e.km * part) / (all || 1), pts });
    };
    cut(0, k, e.a, node);
    cut(k, e.pts.length - 1, node, e.b);
  }
  rail.edges = rail.edges.filter((_, i) => !drop.has(i));
  stations.push({ name: stationName(s.tags), p, node });
}
{
  const c = components(rail);
  log('rail parts', c.km.slice(0, 8).map(Math.round));
  rail = contract(rail, new Set(stations.map((s) => s.node)), true);
  const c2 = components(rail);
  rail.edges = rail.edges.filter((e) => (c2.km[c2.of.get(e.a)!] ?? 0) > 12);
}
const railNodes = new Set(usedNodes(rail));
const live = stations.filter((s) => railNodes.has(s.node));
log(
  'rail',
  railNodes.size,
  'nodes',
  rail.edges.length,
  'links',
  sum(rail.edges),
  'km;',
  live.length,
  'stations;',
  live.filter((s) => !bangla.test(s.name)).length,
  'without a Bangla name',
);

// The station a district town is known by: its name is in the station's name, or it is the well-known one.
const KNOWN: Record<string, string> = { '26': 'কমলাপুর' };
const plain = (t: string) => norm(t).replace(/[^\u0980-\u09ff]/g, '');
const mainStation: Record<string, number> = {};
districts.forEach((d) => {
  const t = towns.find((x) => x.id === d.id)!;
  const want = plain(KNOWN[d.id] ?? d.name.bn);
  const hit = live
    .map((s, i) => ({
      i,
      name: plain(s.name),
      d: Math.hypot(s.p[0] - t.p[0], s.p[1] - t.p[1]) * UNIT,
    }))
    .filter((x) => x.d < 14 && x.name.startsWith(want))
    .sort((a, b) => a.name.length - b.name.length || a.d - b.d)[0];
  if (hit) mainStation[d.id] = hit.i;
});
log('district towns with a station of their own name:', Object.keys(mainStation).length);

/* ---------- launch routes from Dhaka ---------- */
// Which routes run: The Business Standard, 8 March 2025. The course follows OSM ferry lines and river centre lines.
const GHAT: Record<string, { name: string; lat: number; lon: number; district: string }> = {
  dhaka: { name: 'সদরঘাট', lat: 23.7048, lon: 90.4135, district: '26' },
  chandpur: { name: 'চাঁদপুর ঘাট', lat: 23.2325, lon: 90.6395, district: '13' },
  barishal: { name: 'বরিশাল ঘাট', lat: 22.7005, lon: 90.3755, district: '06' },
  bhola: { name: 'ভোলা ঘাট', lat: 22.6985, lon: 90.6205, district: '09' },
  patuakhali: { name: 'পটুয়াখালী ঘাট', lat: 22.3625, lon: 90.3355, district: '78' },
  barguna: { name: 'বরগুনা ঘাট', lat: 22.1545, lon: 90.1255, district: '04' },
  hatiya: { name: 'হাতিয়া ঘাট', lat: 22.3465, lon: 91.0395, district: '75' },
};
const inSouth = (w: { geometry: LatLon[] }) =>
  w.geometry.some((p) => p.lat < 23.95 && p.lat > 21.9 && p.lon > 89.9 && p.lon < 91.3);
const riverWays: Way[] = [
  ...osm('rivers').filter(inSouth),
  // Small channels only near Patuakhali and Barguna, where the long river lines stop short;
  // further north they would invent a shortcut the launches don't take.
  ...osm('southrivers').filter((w) => w.geometry.every((p) => p.lat < 22.62)),
].map((w) => ({ pts: w.geometry, cls: 1 }));
const lineWays: Way[] = osm('ferry').flatMap((f): Way[] =>
  f.type === 'way' && f.geometry.length > 1 && inSouth(f) ? [{ pts: f.geometry, cls: 0 }] : [],
);
const water = buildGraph([...riverWays, ...lineWays], pr, 0.9);
const wc = components(water);
const ends: Record<string, P> = {};
const launches: { from: string; to: string; km: number; pts: P[] }[] = [];
for (const to of ['chandpur', 'barishal', 'bhola', 'patuakhali', 'barguna', 'hatiya']) {
  const a = nearest(water, at(GHAT.dhaka!), (n) => wc.of.get(n) === 0);
  const b = nearest(water, at(GHAT[to]!), (n) => wc.of.get(n) === 0);
  const r = path(water, a[1], b[1], (e) => e.km * (e.cls === 0 ? 0.55 : 1));
  if (!r) {
    log('launch', to, 'no water path');
    continue;
  }
  const pts = [at(GHAT.dhaka!)].concat(
    r.edges.flatMap(({ e, back }) => (back ? e.pts.slice().reverse() : e.pts)),
    [at(GHAT[to]!)],
  );
  const len = r.edges.reduce((s, x) => s + x.e.km, 0);
  log(
    'launch Dhaka to',
    to,
    Math.round(len),
    'km, on mapped ferry lines',
    Math.round((100 * r.edges.filter((x) => x.e.cls === 0).reduce((s, x) => s + x.e.km, 0)) / len) +
      '%',
    'ends',
    (a[0] * 0.49).toFixed(1),
    (b[0] * 0.49).toFixed(1),
  );
  if (b[0] * 0.49 > 1) ends[to] = water.nodes[b[1]]!; // the mapped water ends short of the town: use its end
  launches.push({ from: 'dhaka', to, km: len, pts: ends[to] ? pts.slice(0, -1) : pts });
}

/* ---------- write the network ---------- */
const pack = (g: Graph, tol: number) => {
  const ids = [...new Set(g.edges.flatMap((e) => [e.a, e.b]))];
  const re = new Map(ids.map((n, i) => [n, i]));
  return {
    re,
    n: ids.length,
    a: g.edges.map((e) => re.get(e.a)!),
    b: g.edges.map((e) => re.get(e.b)!),
    c: g.edges.map((e) => e.cls % 10),
    d: g.edges.map((e) => Math.round(e.km * 10)),
    g: g.edges.map((e) => encode(simplify(e.pts, tol))),
  };
};
const { re: roadIx, ...roads } = pack(road, 0.07);
log('road nodes in the file', roadIx.size);
const { re: railIx, ...rails } = pack(rail, 0.07);
const round = (p: P) => p.map((v) => Math.round(v * Q) / Q);
mkdirSync('public/geo', { recursive: true });
const travel = {
  v: 1,
  q: Q,
  source: 'OpenStreetMap contributors, ODbL 1.0',
  built: '2026-12-24',
  towns: Object.fromEntries(towns.map((t) => [t.id, round(t.p)])),
  road: {
    ...roads,
    ferries: Object.fromEntries(
      road.edges.flatMap((e, i) =>
        e.cls >= FERRY && e.cls % 10 === FERRY ? [[i, ferryNames[(e.cls - FERRY) / 10]!]] : [],
      ),
    ),
  },
  rail: {
    ...rails,
    main: mainStation,
    stations: live.map((s) => [railIx.get(s.node)!, s.name, ...round(s.p)]),
  },
  launch: {
    ghats: Object.fromEntries(
      Object.entries(GHAT).map(([k, g]) => [
        k,
        { name: g.name, district: g.district, p: round(ends[k] ?? at(g)) },
      ]),
    ),
    routes: launches.map((l) => ({
      from: l.from,
      to: l.to,
      d: Math.round(l.km * 10),
      g: encode(simplify(l.pts, 0.12)),
    })),
  },
};
writeFileSync('public/geo/travel.json', JSON.stringify(travel));

/* ---------- water and forest for drawing ---------- */
const join = (parts: P[][]): P[][] => {
  // Multipolygon outlines arrive in pieces: chain them end to end into closed rings.
  const k = (p: P) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`;
  const open = parts.filter((p) => p.length > 1);
  const rings: P[][] = [];
  while (open.length) {
    let ring = open.pop()!;
    for (let moved = true; moved && k(ring[0]!) !== k(ring[ring.length - 1]!);) {
      moved = false;
      for (let i = 0; i < open.length; i++) {
        const o = open[i]!;
        const end = k(ring[ring.length - 1]!);
        if (k(o[0]!) === end) ring = ring.concat(o.slice(1));
        else if (k(o[o.length - 1]!) === end) ring = ring.concat(o.slice(0, -1).reverse());
        else continue;
        open.splice(i, 1);
        moved = true;
        break;
      }
    }
    rings.push(ring);
  }
  return rings;
};
const rings = (els: Osm[]) =>
  els.flatMap((e) =>
    e.type === 'way'
      ? [e.geometry.map(at)]
      : join(
          (e.members ?? [])
            .filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry)
            .map((m) => m.geometry!.map(at)),
        ),
  );
const holes = (els: Osm[]) =>
  els.flatMap((e) =>
    e.type === 'relation'
      ? join(
          (e.members ?? [])
            .filter((m) => m.type === 'way' && m.role === 'inner' && m.geometry)
            .map((m) => m.geometry!.map(at)),
        )
      : [],
  );
const level = (rs: P[][], tol: number, min: number) =>
  rs
    .filter((r) => area(r) > min)
    .map((r) => encode(simplify(r, tol)))
    .filter((s) => s.length > 10);
const waterEls = osm('water');
const W = rings(waterEls);
const H = holes(waterEls);
const F = rings(osm('forest'));

/* The great rivers as lines with a width. Their outlines are relations, which `out tags geom` in
   fetch.mjs returns without members, so they are drawn from their centre lines instead. The widths
   (in map units, one is 0.49 km) are rounded, typical values for each stretch, not a survey. */
const JAMUNA = 232252697;
const LOWER_PADMA = 82854640;
const LOWER_MEGHNA = 630320743;
const WIDTH: Record<number, number> = {
  [JAMUNA]: 8,
  232252698: 7,
  [LOWER_PADMA]: 7,
  383266789: 5,
  [LOWER_MEGHNA]: 9,
  908091551: 10,
  288284424: 4.5,
  648635415: 5,
};
/** Name in OpenStreetMap, width where the line above gives none, and the name on the map. */
const RIVERS: [match: RegExp, width: number, name?: string, on?: number][] = [
  [/^Padma/, 4, 'পদ্মা', LOWER_PADMA],
  [/^Jamuna River/, 2, 'যমুনা', JAMUNA],
  [/^Meghna River/, 2, 'মেঘনা', LOWER_MEGHNA],
  [/^Brahmaputra$/, 4, 'ব্রহ্মপুত্র', 232252698],
  [/^Teesta/, 1.6, 'তিস্তা', 630325518],
  [/^Surma/, 1, 'সুরমা', 45425042],
  [/^Kushiyara/, 1, 'কুশিয়ারা', 45425290],
  [/^Karnaphuli/, 1.6, 'কর্ণফুলী', 30668856],
  [/^Arial Kha/, 1.4, 'আড়িয়াল খাঁ', 716026823],
  [/^(Gorai-Madhumati|Madhumoti)/, 1, 'মধুমতী', 288288169],
  [/^Sangu/, 0.8, 'সাঙ্গু', 126408661],
  [/^(Bishkhali|Burishwar|Kirtankhola|Tetulia|Shibsa|Pasur)/, 1.6],
  [
    /^(Dhaleshwari|Buriganga|Dharla|Brahmaputra River|Old Brahmaputra|Bhairab|Atrai|Karatoya|Matamuhuri|Feni River)/,
    0.6,
  ],
];
const byWidth = new Map<number, P[][]>();
const riverNames: { s: string; x: number; y: number; a: number; w: number }[] = [];
for (const w of osm('rivers')) {
  const tag = w.tags['name:en'] ?? w.tags.name ?? '';
  const known = RIVERS.find(([m]) => m.test(tag));
  if (!known || !w.geometry) continue;
  const line = w.geometry.map(at);
  const width = WIDTH[w.id] ?? known[1];
  byWidth.set(width, [...(byWidth.get(width) ?? []), line]);
  if (known[3] !== w.id || !known[2]) continue;
  // The name sits half way along, turned with the river but never upside down.
  const m = line[Math.floor(line.length / 2)]!;
  const near = line.filter((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < 16);
  const [p0, p1] = [near[0]!, near[near.length - 1]!];
  let a = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
  if (Math.abs(a) > Math.PI / 2) a -= Math.sign(a) * Math.PI;
  riverNames.push({
    s: known[2],
    x: Math.round((p0[0] + p1[0]) / 2),
    y: Math.round((p0[1] + p1[1]) / 2),
    a: Math.round(a * 100) / 100,
    w: width,
  });
}
const rivers = Array.from(byWidth, ([w, lines]) => ({
  w,
  g: lines.map((l) => encode(simplify(l, 0.25))),
})).sort((x, y) => y.w - x.w);
const far = {
  v: 1,
  q: Q,
  source: travel.source,
  water: level(W, 0.6, 7),
  rivers,
  names: riverNames,
};
writeFileSync('public/geo/water.json', JSON.stringify(far));
const base = {
  v: 1,
  q: Q,
  source: travel.source,
  near: level(W, 0.12, 0.35),
  nearHoles: level(H, 0.12, 0.5),
  forest: level(F, 0.7, 12),
};
writeFileSync('public/geo/base.json', JSON.stringify(base));
void import('node:zlib').then(({ gzipSync }) => {
  for (const f of ['travel', 'base', 'water']) {
    const b = readFileSync(`public/geo/${f}.json`);
    log(
      f,
      (b.length / 1024).toFixed(0),
      'KB,',
      (gzipSync(b).length / 1024).toFixed(0),
      'KB gzipped',
    );
  }
  log('water rings', far.water.length, base.near.length, 'forest', base.forest.length);
});
