// Step 3: map geometry for the three map levels, pre-projected (Web Mercator) as SVG paths.
//   national.json           64 dissolved district outlines + label points + office counts
//   districts/{id}.json     the district's upazilas (~55 m), other districts in view, office points
//   upazila/{id}.json       the same upazilas at finer detail (~15 m) for upazila zoom, same projection
//   marks.json, marks.svg   64 district marks in a 64×64 viewBox (the DistrictMark sprite)
//   neighbours.json         adjacent districts, clockwise from north
// Every file must stay ≤ 30 KB gzipped (ARCHITECTURE §6); the step fails above it.
//
//   node data-pipeline/geo/build.ts
import mapshaper from 'mapshaper';
import path from 'node:path';
import type { AdminMaster } from '../admin-master/build.ts';
import type { PipelineOffice } from '../kml-import/build.ts';
import { isMain } from '../lib/cli.ts';
import {
  bboxOf,
  fitProjection,
  labelPoint,
  mercX,
  mercY,
  polygonsOf,
  project,
  ringArea,
  ringsToPath,
  simplifyRing,
  type BBox,
  type MultiPolygonCoords,
  type PolygonGeometry,
  type Position,
  type Projection,
  type Ring,
} from '../lib/geo.ts';
import { gzipBytes, kb, readJson, readText, writeJson, writeText } from '../lib/io.ts';
import { OUT, REPORT, SOURCES } from '../lib/paths.ts';

export const GEO_BUDGET_GZ = 30 * 1024;
export const NATIONAL_TARGET_GZ = 25 * 1024;

/** Simplification ladders in metres: the first that fits the budget wins (per file). */
export const LEVELS = {
  national: { tolerances: [350, 500, 700, 900], width: 1000, islandKm2: 4 },
  district: { tolerances: [55, 70, 90, 120], width: 4000, pad: 0.12 },
  upazila: { tolerances: [8, 12, 15, 20, 30], width: 4000 },
  context: { tolerance: 250 },
  marks: { tolerance: 300, size: 64, pad: 4, simplify: 0.5, decimals: 1 },
} as const;

interface Feature {
  properties: Record<string, string | number>;
  geometry: PolygonGeometry | null;
}

async function runMapshaper(
  commands: string,
  inputs: Record<string, string>,
): Promise<Record<string, Feature[]>> {
  const out = await mapshaper.applyCommands(commands, inputs);
  const layers: Record<string, Feature[]> = {};
  for (const [name, buf] of Object.entries(out)) {
    const text = typeof buf === 'string' ? buf : Buffer.from(buf).toString('utf8');
    layers[name.replace(/\.json$/, '')] = (JSON.parse(text) as { features: Feature[] }).features;
  }
  return layers;
}

/** Upazilas simplified at `metres` (topology kept across units), plus their district dissolve. */
async function simplified(
  src: string,
  metres: number,
): Promise<{ up: Feature[]; dist: Feature[] }> {
  const layers = await runMapshaper(
    `-i in.json name=up -each "did=GeoCode.substr(2,2)" -simplify interval=${metres} keep-shapes ` +
      `-dissolve did + name=dist -o target=* format=geojson precision=0.000001`,
    { 'in.json': src },
  );
  return { up: layers['up'] ?? [], dist: layers['dist'] ?? [] };
}

function polys(f: Feature): MultiPolygonCoords {
  return f.geometry ? polygonsOf(f.geometry) : [];
}

/** All rings of a (multi)polygon, dropping parts whose outer ring is under `minArea` (projected units²). */
function rings(mp: MultiPolygonCoords, pr: Projection | null = null, minArea = 0): Ring[] {
  const out: Ring[] = [];
  for (const poly of mp) {
    const outer = poly[0];
    if (!outer) continue;
    if (minArea > 0 && pr) {
      const a = Math.abs(ringArea(outer.map((p) => project(p, pr))));
      if (a < minArea) continue;
    }
    out.push(...poly);
  }
  return out;
}

const roundPt = (p: Position): [number, number] => [Math.round(p[0]), Math.round(p[1])];

function projectMp(mp: MultiPolygonCoords, pr: Projection): MultiPolygonCoords {
  return mp.map((poly) => poly.map((ring) => ring.map((p) => project(p, pr))));
}

/** Label anchor in projected units: the pole of inaccessibility of the largest part. */
function label(mp: MultiPolygonCoords, pr: Projection): [number, number] {
  return roundPt(labelPoint(projectMp(mp, pr), 1));
}

function jsonSize(data: unknown): { raw: number; gz: number; text: string } {
  const text = JSON.stringify(data) + '\n';
  return { raw: Buffer.byteLength(text, 'utf8'), gz: gzipBytes(text), text };
}

function bboxUnion(a: BBox, b: BBox): BBox {
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

function intersects(a: BBox, b: BBox): boolean {
  return a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
}

// ---- Neighbours ---------------------------------------------------------------------------

/**
 * Districts that share at least two boundary vertices in the source polygons (the file is
 * topologically clean: shared borders share vertices), ordered clockwise from north by the
 * bearing from the district's label point to the middle of the shared border.
 */
export function neighbours(
  units: { districtId: string; polys: MultiPolygonCoords }[],
  labels: Map<string, Position>,
): Map<string, string[]> {
  const cell = new Map<string, Set<string>>();
  for (const u of units)
    for (const poly of u.polys)
      for (const ring of poly)
        for (const [x, y] of ring) {
          const k = `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`;
          let s = cell.get(k);
          if (!s) cell.set(k, (s = new Set()));
          s.add(u.districtId);
        }
  const shared = new Map<string, Map<string, Position[]>>();
  for (const [k, s] of cell) {
    if (s.size < 2) continue;
    const [x, y] = k.split(',').map((n) => Number(n) / 1e6) as [number, number];
    for (const a of s)
      for (const b of s) {
        if (a === b) continue;
        const m = shared.get(a) ?? new Map<string, Position[]>();
        m.set(b, [...(m.get(b) ?? []), [x, y]]);
        shared.set(a, m);
      }
  }
  const out = new Map<string, string[]>();
  for (const [a, m] of shared) {
    const origin = labels.get(a);
    if (!origin) continue;
    const list = [...m.entries()]
      .filter(([, pts]) => pts.length >= 2)
      .map(([b, pts]) => {
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        // Bearing on the Mercator plane: 0 = north, clockwise.
        const dx = mercX(cx) - mercX(origin[0]);
        const dy = mercY(origin[1]) - mercY(cy);
        const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
        return { b, bearing: (bearing + 360) % 360 };
      })
      .sort((p, q) => p.bearing - q.bearing)
      .map((x) => x.b);
    out.set(a, list);
  }
  return out;
}

// ---- Marks ---------------------------------------------------------------------------------

/** District outline fitted into a 64×64 box (4 px padding), simplified, 1 decimal place. */
export function markPath(mp: MultiPolygonCoords): string {
  const { size, pad, simplify, decimals } = LEVELS.marks;
  const b = bboxOf(mp);
  const x0 = mercX(b.minX);
  const x1 = mercX(b.maxX);
  const y0 = mercY(b.maxY);
  const y1 = mercY(b.minY);
  const k = (size - 2 * pad) / Math.max(x1 - x0, y1 - y0);
  const pr: Projection = {
    type: 'web-mercator-unit',
    k,
    tx: pad + (size - 2 * pad - (x1 - x0) * k) / 2 - x0 * k,
    ty: pad + (size - 2 * pad - (y1 - y0) * k) / 2 - y0 * k,
  };
  const out: Ring[] = [];
  for (const poly of mp) {
    const outer = poly[0];
    if (!outer) continue;
    const projected = outer.map((p) => project(p, pr));
    // Islands under ~1.5 px² vanish at mark size.
    if (Math.abs(ringArea(projected)) < 1.5) continue;
    out.push(simplifyRing(projected, simplify));
  }
  return ringsToPath(out, null, decimals);
}

function sprite(marks: Record<string, string>): string {
  const symbols = Object.entries(marks)
    .map(
      ([id, d]) => `<symbol id="district-mark-${id}" viewBox="0 0 64 64"><path d="${d}"/></symbol>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${symbols}</svg>\n`;
}

// ---- Build ----------------------------------------------------------------------------------

export interface GeoFileReport {
  file: string;
  tolerance: number;
  raw: number;
  gz: number;
}

interface Pick<T> {
  data: T;
  tolerance: number;
  raw: number;
  gz: number;
  text: string;
}

/** Tries tolerances in order and keeps the first result within the budget. */
function firstFit<T>(
  tolerances: readonly number[],
  make: (t: number) => T,
  budget: number,
  label: string,
): Pick<T> {
  let last: Pick<T> | undefined;
  for (const t of tolerances) {
    const data = make(t);
    const s = jsonSize(data);
    last = { data, tolerance: t, ...s };
    if (s.gz <= budget) return last;
  }
  throw new Error(
    `${label}: ${kb(last?.gz ?? 0)} gzipped at ${last?.tolerance} m is over the ${kb(budget)} budget`,
  );
}

export async function build(): Promise<GeoFileReport[]> {
  const master = readJson<AdminMaster>(OUT.adminMaster);
  const offices = readJson<PipelineOffice[]>(OUT.offices);
  const src = readText(SOURCES.upazilas);
  const raw = (JSON.parse(src) as { features: Feature[] }).features;
  const reports: GeoFileReport[] = [];
  const write = (
    rel: string,
    p: { data: unknown; tolerance: number; raw: number; gz: number },
  ): void => {
    writeJson(path.join(OUT.geoDir, rel), p.data);
    reports.push({ file: rel, tolerance: p.tolerance, raw: p.raw, gz: p.gz });
  };

  // Simplify once per tolerance used anywhere (mapshaper keeps shared borders identical).
  const all = new Set<number>([
    ...LEVELS.national.tolerances,
    ...LEVELS.district.tolerances,
    ...LEVELS.upazila.tolerances,
    LEVELS.context.tolerance,
    LEVELS.marks.tolerance,
  ]);
  const cache = new Map<number, { up: Feature[]; dist: Feature[] }>();
  for (const t of all) cache.set(t, await simplified(src, t));
  const at = (t: number): { up: Feature[]; dist: Feature[] } =>
    cache.get(t) as { up: Feature[]; dist: Feature[] };
  const distGeom = (t: number, id: string): MultiPolygonCoords =>
    polys(at(t).dist.find((f) => String(f.properties['did']) === id) as Feature);
  const upGeom = (t: number, id: string): MultiPolygonCoords =>
    polys(at(t).up.find((f) => String(f.properties['GeoCode']) === id) as Feature);

  const districtIds = master.districts.map((d) => d.id);
  const rawUnits = raw.map((f) => ({
    id: String(f.properties['GeoCode']),
    districtId: String(f.properties['GeoCode']).slice(2, 4),
    polys: f.geometry ? polygonsOf(f.geometry) : [],
  }));
  const districtBBox = new Map(
    districtIds.map((id) => [
      id,
      bboxOf(rawUnits.filter((u) => u.districtId === id).flatMap((u) => u.polys)),
    ]),
  );

  // National.
  const countryBBox = [...districtBBox.values()].reduce(bboxUnion);
  const nat = fitProjection(countryBBox, LEVELS.national.width, 10);
  const minIsland = LEVELS.national.islandKm2; // in projected units² below (1 unit ≈ 0.6 km)
  const national = firstFit(
    LEVELS.national.tolerances,
    (t) => ({
      v: 1,
      level: 'national',
      tolerance_m: t,
      projection: nat.projection,
      view_box: [0, 0, nat.width, nat.height],
      districts: master.districts.map((d) => {
        const mp = distGeom(t, d.id);
        return {
          id: d.id,
          division_id: d.division_id,
          d: ringsToPath(rings(mp, nat.projection, minIsland), nat.projection),
          label: label(mp, nat.projection),
          office_count: d.office_count,
          branch_count: d.branch_count,
        };
      }),
    }),
    NATIONAL_TARGET_GZ,
    'national.json',
  );
  write('national.json', national);

  // Neighbours (from the raw polygons; exact shared vertices).
  const rawLabels = new Map(
    districtIds.map((id) => [
      id,
      labelPoint(
        rawUnits.filter((u) => u.districtId === id).flatMap((u) => u.polys),
        0.001,
      ),
    ]),
  );
  const nb = neighbours(rawUnits, rawLabels);
  const neighbourList = Object.fromEntries(districtIds.map((id) => [id, nb.get(id) ?? []]));
  const nbSize = jsonSize(neighbourList);
  write('neighbours.json', { data: neighbourList, tolerance: 0, raw: nbSize.raw, gz: nbSize.gz });

  // Marks.
  const marks = Object.fromEntries(
    districtIds.map((id) => [id, markPath(distGeom(LEVELS.marks.tolerance, id))]),
  );
  const mSize = jsonSize(marks);
  write('marks.json', {
    data: marks,
    tolerance: LEVELS.marks.tolerance,
    raw: mSize.raw,
    gz: mSize.gz,
  });
  const svg = sprite(marks);
  writeText(path.join(OUT.geoDir, 'marks.svg'), svg);
  reports.push({
    file: 'marks.svg',
    tolerance: LEVELS.marks.tolerance,
    raw: Buffer.byteLength(svg),
    gz: gzipBytes(svg),
  });

  // District and upazila levels.
  const ctxT = LEVELS.context.tolerance;
  for (const d of master.districts) {
    const bb = districtBBox.get(d.id) as BBox;
    const padX = (bb.maxX - bb.minX) * LEVELS.district.pad;
    const padY = (bb.maxY - bb.minY) * LEVELS.district.pad;
    const view: BBox = {
      minX: bb.minX - padX,
      minY: bb.minY - padY,
      maxX: bb.maxX + padX,
      maxY: bb.maxY + padY,
    };
    const fit = fitProjection(view, LEVELS.district.width, 0);
    const pr = fit.projection;
    const ups = master.upazilas.filter((u) => u.district_id === d.id);
    const pts = offices
      .filter((o) => o.district_id === d.id)
      .map((o) => {
        const [x, y] = roundPt(project([o.location.lon, o.location.lat], pr));
        return { id: o.office_id, x, y, c: o.category };
      });
    const context = districtIds
      .filter((id) => id !== d.id && intersects(districtBBox.get(id) as BBox, view))
      .map((id) => {
        const mp = distGeom(ctxT, id);
        return { id, d: ringsToPath(rings(mp), pr), label: label(mp, pr) };
      });
    const district = firstFit(
      LEVELS.district.tolerances,
      (t) => ({
        v: 1,
        level: 'district',
        district_id: d.id,
        tolerance_m: t,
        projection: pr,
        view_box: [0, 0, fit.width, fit.height],
        outline: ringsToPath(rings(distGeom(t, d.id)), pr),
        upazilas: ups.map((u) => {
          const mp = upGeom(t, u.id);
          return { id: u.id, d: ringsToPath(rings(mp), pr), label: label(mp, pr) };
        }),
        context,
        offices: pts,
      }),
      GEO_BUDGET_GZ,
      `districts/${d.id}.json`,
    );
    write(`districts/${d.id}.json`, district);

    const detail = firstFit(
      LEVELS.upazila.tolerances,
      (t) => ({
        v: 1,
        level: 'upazila',
        district_id: d.id,
        tolerance_m: t,
        projection: pr,
        view_box: [0, 0, fit.width, fit.height],
        // One decimal place: at upazila zoom a unit of the district grid (~12–40 m) shows.
        upazilas: ups.map((u) => ({ id: u.id, d: ringsToPath(rings(upGeom(t, u.id)), pr, 1) })),
      }),
      GEO_BUDGET_GZ,
      `upazila/${d.id}.json`,
    );
    write(`upazila/${d.id}.json`, detail);
  }
  return reports;
}

export function sizesReport(reports: GeoFileReport[]): string {
  const group = (prefix: string) => reports.filter((r) => r.file.startsWith(prefix));
  const sum = (rs: GeoFileReport[], k: 'raw' | 'gz') => rs.reduce((s, r) => s + r[k], 0);
  const maxBy = (rs: GeoFileReport[]) => rs.reduce((m, r) => (r.gz > m.gz ? r : m));
  const lines = [
    '# Geo output sizes',
    '',
    'Generated by `data-pipeline/geo/build.ts`. Budget: any one geo file ≤ 30 KB gzipped (ARCHITECTURE §6); national target ≤ ~25 KB. Tolerances are mapshaper `interval=` metres; each file uses the finest tolerance of its ladder that fits.',
    '',
    '| File | Tolerance | Raw | Gzipped |',
    '| --- | --- | --- | --- |',
    ...reports
      .filter((r) => !r.file.includes('/'))
      .map(
        (r) =>
          `| ${r.file} | ${r.tolerance ? `${r.tolerance} m` : '—'} | ${kb(r.raw)} | ${kb(r.gz)} |`,
      ),
    '',
  ];
  for (const [prefix, title] of [
    ['districts/', 'District level (64 files)'],
    ['upazila/', 'Upazila level (64 files)'],
  ] as const) {
    const rs = group(prefix);
    if (!rs.length) continue;
    const big = maxBy(rs);
    const tol = new Map<number, number>();
    for (const r of rs) tol.set(r.tolerance, (tol.get(r.tolerance) ?? 0) + 1);
    lines.push(
      `## ${title}`,
      '',
      `Total ${kb(sum(rs, 'raw'))} raw / ${kb(sum(rs, 'gz'))} gzipped. Largest: ${big.file} ${kb(big.gz)} gzipped at ${big.tolerance} m. Tolerances used: ${[...tol.entries()].map(([t, n]) => `${t} m × ${n}`).join(', ')}.`,
      '',
      '| File | Tolerance | Raw | Gzipped |',
      '| --- | --- | --- | --- |',
      ...rs.map((r) => `| ${r.file} | ${r.tolerance} m | ${kb(r.raw)} | ${kb(r.gz)} |`),
      '',
    );
  }
  return lines.join('\n');
}

export async function main(): Promise<GeoFileReport[]> {
  const reports = await build();
  writeText(REPORT.geoSizes, sizesReport(reports));
  const nat = reports.find((r) => r.file === 'national.json');
  const largest = reports
    .filter((r) => r.file.includes('/'))
    .reduce((m, r) => (r.gz > m.gz ? r : m));
  console.log(
    `geo: ${reports.length} files; national ${kb(nat?.gz ?? 0)} gz at ${nat?.tolerance} m` +
      `${(nat?.gz ?? 0) > NATIONAL_TARGET_GZ ? ' (over the ~25 KB target)' : ''}; largest ${largest.file} ${kb(largest.gz)} gz`,
  );
  return reports;
}

if (isMain(import.meta.url)) await main();
