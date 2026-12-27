// The map's fixed content: districts, service points, and the layers that arrive later
// (big rivers, then close-up rivers and forests, then roads and railways).
import { decodeLine, ROAD, type Network } from '../../lib/travel/index.ts';
import {
  addLine,
  boxOf,
  EMPTY,
  inside,
  rings,
  segmentGap,
  sketch,
  solid,
  svgPath,
  Tiles,
  trace,
  union,
  type Box,
  type Ring,
} from './geometry.ts';
import type { DistrictDetail, Fit, MapDistrict, MapPoint, XY } from './types.ts';

export interface District {
  id: string;
  name: string;
  label: XY;
  total: number;
  rings: Ring[];
  path: Path2D;
  box: Box;
}
export interface Point extends MapPoint {
  i: number;
  jitter: number;
}
export interface Detail {
  rings: Ring[];
  outline: Path2D;
  box: Box;
  near: Path2D;
  rest: Path2D;
  upazilas: { id: string; name: string | null; path: Path2D; box: Box; label: XY }[];
}
export interface WaterFile {
  q: number;
  /** Outlines of wide water: lakes, tidal rivers. */
  water: string[];
  /** The rivers as lines, with their typical width in map units, widest first. */
  rivers: { w: number; g: string[] }[];
  /** `a` is the angle along the river, in radians. */
  names: { s: string; x: number; y: number; a: number; w: number }[];
}
export interface BaseFile {
  q: number;
  near: string[];
  nearHoles: string[];
  forest: string[];
}

/** Colour ramp for the glow over dense areas: value, r, g, b, alpha. */
const RAMP: [number, number, number, number, number][] = [
  [0, 90, 8, 62, 0],
  [0.2, 110, 6, 74, 0.16],
  [0.42, 176, 0, 106, 0.36],
  [0.64, 236, 40, 150, 0.62],
  [0.84, 255, 140, 198, 0.84],
  [1, 255, 232, 243, 0.96],
];

export class MapModel {
  readonly districts: District[];
  points: Point[] = [];
  readonly index = new Map<string, number>();
  readonly byId = new Map<string, Point>();
  readonly all = new Path2D();
  /** The same outlines with far fewer corners, for frames in which the map flies past. */
  readonly sketch = new Path2D();
  readonly box: Box;
  readonly details = new Map<string, Detail>();
  readonly photos = new Map<string, HTMLImageElement>();
  haze: HTMLCanvasElement;
  far: Path2D | null = null;
  rivers: { w: number; path: Path2D }[] = [];
  riverNames: WaterFile['names'] = [];
  near: Tiles | null = null;
  forest: Tiles | null = null;
  roads: Tiles[] = [];
  rail: Tiles | null = null;
  ferries: Tiles | null = null;

  constructor(districts: readonly MapDistrict[], points: readonly MapPoint[]) {
    this.districts = districts.map((d, i) => {
      const rs = solid(rings(d.outline));
      const path = trace(new Path2D(), rs);
      this.all.addPath(path);
      rs.forEach((r) => sketch(this.sketch, r));
      this.index.set(d.id, i);
      return {
        id: d.id,
        name: d.name,
        label: [d.label[0]!, d.label[1]!],
        total: d.total,
        rings: rs,
        path,
        box: boxOf(rs),
      };
    });
    this.box = this.districts.reduce((b, d) => union(b, d.box), EMPTY);
    this.haze = this.density();
    this.setPoints(points);
  }
  /** The service points arrive after the outlines. */
  setPoints(points: readonly MapPoint[]): void {
    this.byId.clear();
    this.points = points.map((p, i) => ({ ...p, i, jitter: ((i * 37) % 100) / 100 }));
    this.points.forEach((p) => this.byId.set(p.id, p));
    this.haze = this.density();
  }

  /** Light over dense areas: a smoothed count of points on a fixed ramp, so it never clips to neon. */
  private density(): HTMLCanvasElement {
    const w = 250;
    const h = 350;
    const f = new Float32Array(w * h);
    for (const p of this.points) {
      const cx = Math.round(p.x / 4);
      const cy = Math.round(p.y / 4);
      for (let y = Math.max(0, cy - 7); y <= Math.min(h - 1, cy + 7); y++)
        for (let x = Math.max(0, cx - 7); x <= Math.min(w - 1, cx + 7); x++) {
          const d = 4 * ((x - cx) ** 2 + (y - cy) ** 2);
          f[y * w + x]! += Math.exp(-d / 60) * 0.45 + Math.exp(-d / 9);
        }
    }
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const im = ctx.createImageData(w, h);
    f.forEach((n, i) => {
      const v = 1 - Math.exp(-n / 7.5);
      if (v < 0.004) return;
      let r = 1;
      while (r < RAMP.length - 1 && RAMP[r]![0] < v) r++;
      const a = RAMP[r - 1]!;
      const b = RAMP[r]!;
      const t = (v - a[0]) / (b[0] - a[0]);
      for (let k = 0; k < 4; k++)
        im.data[i * 4 + k] = (a[k + 1]! + (b[k + 1]! - a[k + 1]!) * t) * (k === 3 ? 255 : 1);
    });
    ctx.putImageData(im, 0, 0);
    return c;
  }

  setWater(f: WaterFile): void {
    const p = new Path2D();
    for (const g of f.water) {
      const l = decodeLine(g, f.q);
      const r: Ring = [];
      for (let i = 0; i < l.length; i += 2) r.push([l[i]!, l[i + 1]!]);
      trace(p, [r]);
    }
    this.far = p;
    this.rivers = f.rivers.map(({ w, g }) => {
      const path = new Path2D();
      g.forEach((l) => addLine(path, decodeLine(l, f.q)));
      return { w, path };
    });
    this.riverNames = f.names;
  }
  setBase(f: BaseFile): void {
    this.near = new Tiles(f.near, f.q, true);
    this.forest = new Tiles(f.forest, f.q, true, 300);
  }
  setNetwork(n: Network): void {
    this.roads = [ROAD.motorway, ROAD.trunk, ROAD.primary, ROAD.secondary].map(
      (c) =>
        new Tiles(
          n.road.lines.filter((_, i) => n.road.cls[i] === c),
          1,
          false,
        ),
    );
    this.rail = new Tiles(n.rail.lines, 1, false);
    this.ferries = new Tiles(
      [...n.road.lines.filter((_, i) => n.road.cls[i] === ROAD.ferry), ...n.launchLines],
      1,
      false,
    );
  }
  addDetail(id: string, d: DistrictDetail): void {
    if (this.details.has(id)) return;
    const near = new Path2D();
    d.near.forEach((n) => trace(near, n.shape));
    const nearIds = new Set(d.near.map((n) => n.id));
    const rest = new Path2D();
    this.districts.forEach((x) => {
      if (x.id !== id && !nearIds.has(x.id)) rest.addPath(x.path);
    });
    this.details.set(id, {
      rings: d.outline,
      outline: trace(new Path2D(), d.outline),
      box: boxOf(d.outline),
      near,
      rest,
      upazilas: d.upazilas.map((u) => ({
        id: u.id,
        name: u.name,
        path: trace(new Path2D(), u.shape),
        box: boxOf(u.shape),
        label: u.label,
      })),
    });
  }

  district(id: string): District | undefined {
    const i = this.index.get(id);
    return i === undefined ? undefined : this.districts[i];
  }
  boxFor(fit: Fit | undefined): Box {
    if (!fit || fit === 'country') return this.box;
    if ('box' in fit) return [fit.box[0], fit.box[1], fit.box[2], fit.box[3]];
    if ('point' in fit) {
      const p = this.byId.get(fit.point);
      const r = fit.r ?? 12;
      return p ? [p.x - r, p.y - r, p.x + r, p.y + r] : this.box;
    }
    const b = fit.reduce<Box>((s, id) => {
      const d = this.details.get(id)?.box ?? this.district(id)?.box;
      return d ? union(s, d) : s;
    }, EMPTY);
    return b[0] > b[2] ? this.box : b;
  }
  /** The district at a place, or the one whose outline is nearest within `reach` map units. */
  districtAt(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    reach: number,
  ): District | undefined {
    const near = this.districts.filter(
      ({ box: b }) => x > b[0] - reach && x < b[2] + reach && y > b[1] - reach && y < b[3] + reach,
    );
    const hit = near.find((d) => ctx.isPointInPath(d.path, x, y));
    if (hit) return hit;
    let best: District | undefined;
    let least = reach;
    for (const d of near)
      for (const r of d.rings)
        r.forEach((q, i) => {
          const gap = segmentGap(x, y, r[i ? i - 1 : r.length - 1]!, q);
          if (gap < least) {
            least = gap;
            best = d;
          }
        });
    return best;
  }
  /** How far a place is from a district, in map units: 0 inside it. */
  gapTo(id: string, x: number, y: number): number {
    const d = this.district(id);
    if (!d) return Infinity;
    if (d.rings.some((r) => inside(r, x, y))) return 0;
    return Math.min(
      ...d.rings.map((r) =>
        Math.min(...r.map((q, i) => segmentGap(x, y, r[i ? i - 1 : r.length - 1]!, q))),
      ),
    );
  }
  /** The smoothed outline as an SVG path, for the photo-in-outline picture. */
  outline(id: string): string {
    return svgPath((this.details.get(id) ?? this.district(id))!.rings);
  }
}
