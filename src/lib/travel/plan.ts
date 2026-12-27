// Plans a journey between two places by road, rail or river, on the real map lines.
// Distances are measured along the mapped lines. Times are estimates from average speeds
// (below) and always shown as a range with "প্রায়"; they are not a timetable.
import { ROAD, search, type Found, type Graph, type Network, type Start } from './network.ts';
import { joinLines, KM_PER_UNIT, reversed } from './polyline.ts';
import { toMapUnits } from './project.ts';

export type Mode = 'road' | 'rail' | 'river';
export interface Place {
  x: number;
  y: number;
  /** Set when the place is a district town: rail trips then use the town's own station. */
  town?: string;
}
export interface Leg {
  kind: 'road' | 'ferry' | 'rail' | 'launch';
  km: number;
  line: Float32Array;
  /** Named ends, where the leg has them: a station, a ghat, a ferry crossing. */
  from?: string;
  to?: string;
  name?: string;
}
export interface Plan {
  mode: Mode;
  legs: Leg[];
  km: number;
  /** Hours, low and high. */
  hours: [number, number];
  line: Float32Array;
  /** Rail only: the track width changes on the way, so you change trains. */
  change?: boolean;
}
export type NoPlan = { none: 'same' | 'no-rail' | 'no-launch' | 'no-road' };

/** Average speeds in km/h, long stops and city traffic included. */
export const SPEED = { motorway: 65, trunk: 42, primary: 36, secondary: 28, rail: 54, launch: 20 };
const ROAD_SPEED = [SPEED.motorway, SPEED.trunk, SPEED.primary, SPEED.secondary, 12, 20];
/** Waiting, boarding and landing at a vehicle ferry, in hours. */
const FERRY_WAIT = 1.1;
/** A place may be this far from a railway station or ghat and still use it (km, straight line). */
const REACH = { rail: 45, launch: 40 };

const straight = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.y - b.y) * KM_PER_UNIT;

interface Snap {
  link: number;
  /** Index of the nearest point on that link's line. */
  k: number;
  gap: number;
}
function snap(g: Graph, p: Place): Snap {
  let best: Snap = { link: 0, k: 0, gap: Infinity };
  for (let i = 0; i < g.lines.length; i++) {
    if (g.cls[i] === ROAD.ferry || g.cls[i] === ROAD.link) continue;
    const l = g.lines[i]!;
    for (let j = 0; j < l.length; j += 2) {
      const dx = l[j]! - p.x;
      const dy = l[j + 1]! - p.y;
      const d = dx * dx + dy * dy;
      if (d < best.gap) best = { link: i, k: j / 2, gap: d };
    }
  }
  return { ...best, gap: Math.sqrt(best.gap) * KM_PER_UNIT };
}

const share = (l: Float32Array, k: number) => {
  let a = 0;
  let b = 0;
  for (let i = 1; i < l.length / 2; i++) {
    const d = Math.hypot(l[2 * i]! - l[2 * i - 2]!, l[2 * i + 1]! - l[2 * i - 1]!);
    if (i <= k) a += d;
    else b += d;
  }
  return a / (a + b || 1);
};

const roadHours = (g: Graph, i: number) =>
  g.km[i]! / ROAD_SPEED[g.cls[i]!]! + (g.cls[i] === ROAD.ferry ? FERRY_WAIT : 0);

/** The two ways off a link from the point where a place meets it. */
function exits(g: Graph, s: Snap): Start[] {
  const f = share(g.lines[s.link]!, s.k);
  const h = roadHours(g, s.link);
  return [
    { node: g.a[s.link]!, cost: h * f },
    { node: g.b[s.link]!, cost: h * (1 - f) },
  ];
}
/** The piece of a link between a place and the junction the search used. */
function stub(g: Graph, s: Snap, node: number): { line: Float32Array; km: number } {
  const l = g.lines[s.link]!;
  const f = share(l, s.k);
  return g.a[s.link] === node
    ? { line: reversed(l.slice(0, 2 * s.k + 2)), km: g.km[s.link]! * f }
    : { line: l.slice(2 * s.k), km: g.km[s.link]! * (1 - f) };
}

function roadPlan(net: Network, from: Place, to: Place, closed = -1): Plan | NoPlan {
  const g = net.road;
  const a = snap(g, from);
  const b = snap(g, to);
  if (a.link === b.link) {
    const l = g.lines[a.link]!;
    const [lo, hi] = a.k < b.k ? [a.k, b.k] : [b.k, a.k];
    if (lo === hi) return { none: 'same' };
    const cut = l.slice(2 * lo, 2 * hi + 2);
    const km = g.km[a.link]! * Math.abs(share(l, hi) - share(l, lo));
    return finish('road', [{ kind: 'road', km, line: a.k < b.k ? cut : reversed(cut) }], km / 30);
  }
  const found = search(g, exits(g, a), exits(g, b), (i) =>
    i === closed ? Infinity : roadHours(g, i),
  );
  if (!found || !isFinite(found.cost)) return { none: 'no-road' };
  const head = stub(g, a, found.from.node);
  const tail = stub(g, b, found.to.node);
  const legs: Leg[] = [];
  let run: Float32Array[] = [head.line];
  let km = head.km;
  const flush = () => {
    if (km > 0.05) legs.push({ kind: 'road', km, line: joinLines(run) });
    run = [];
    km = 0;
  };
  for (const { i, back } of found.links) {
    const line = back ? reversed(g.lines[i]!) : g.lines[i]!;
    if (g.cls[i] === ROAD.ferry) {
      flush();
      legs.push({ kind: 'ferry', km: g.km[i]!, line, name: net.ferries[i] ?? 'ফেরি' });
    } else {
      run.push(line);
      km += g.km[i]!;
    }
  }
  run.push(reversed(tail.line));
  km += tail.km;
  flush();
  return finish('road', legs, found.cost + (a.gap + b.gap) / 20);
}

function finish(mode: Mode, legs: Leg[], hours: number, extra: Partial<Plan> = {}): Plan {
  const half = (h: number) => Math.max(0.5, Math.round(h * 2) / 2);
  return {
    mode,
    legs,
    km: legs.reduce((s, l) => s + l.km, 0),
    hours: [half(hours * 0.9), half(hours * 1.25)],
    line: joinLines(legs.map((l) => l.line)),
    ...extra,
  };
}

/** Road to a station or ghat; a straight walk when it is close. */
function access(net: Network, from: Place, to: Place): { legs: Leg[]; hours: number } {
  const d = straight(from, to);
  if (d < 1.2) return { legs: [], hours: d / 8 };
  const p = roadPlan(net, from, to);
  if ('none' in p) return { legs: [], hours: d / 20 };
  return { legs: p.legs, hours: (p.hours[0] + p.hours[1]) / 2 };
}

function railPlan(net: Network, from: Place, to: Place): Plan | NoPlan {
  const g = net.rail;
  const near = (p: Place) => {
    const own = p.town === undefined ? undefined : net.stations[net.mainStation[p.town] ?? -1];
    if (own) return [{ s: own, d: straight(p, own) }];
    return net.stations
      .map((s) => ({ s, d: straight(p, s) }))
      .sort((a, b) => a.d - b.d)
      .filter((x, i) => x.d < REACH.rail && i < 4);
  };
  const A = near(from);
  const B = near(to);
  if (!A.length || !B.length) return { none: 'no-rail' };
  const cost = (x: { d: number }) => (x.d * 1.35) / 22;
  const found: Found | null = search(
    g,
    A.map((x) => ({ node: x.s.node, cost: cost(x) })),
    B.map((x) => ({ node: x.s.node, cost: cost(x) })),
    (i) => g.km[i]! / SPEED.rail,
  );
  if (!found || !found.links.length) return { none: 'no-rail' };
  const on = A.find((x) => x.s.node === found.from.node)!.s;
  const off = B.find((x) => x.s.node === found.to.node)!.s;
  // Track width: bit 1 is metre gauge, bit 2 broad gauge (3 carries both, 0 is not recorded).
  // One train can do the trip if either width covers it; short mapping errors are forgiven.
  const missing = (bit: number) =>
    found.links.reduce((s, l) => s + ((g.cls[l.i] || 3) & bit ? 0 : g.km[l.i]!), 0);
  const change = Math.min(missing(1), missing(2)) > 12;
  const km = found.links.reduce((s, l) => s + g.km[l.i]!, 0);
  const first = access(net, from, on);
  const last = access(net, off, to);
  if (first.legs.concat(last.legs).reduce((s, l) => s + l.km, 0) > km) return { none: 'no-rail' };
  const rail: Leg = {
    kind: 'rail',
    km,
    from: on.name,
    to: off.name,
    line: joinLines(found.links.map(({ i, back }) => (back ? reversed(g.lines[i]!) : g.lines[i]!))),
  };
  return finish(
    'rail',
    [...first.legs, rail, ...last.legs],
    km / SPEED.rail + first.hours + last.hours + (change ? 1 : 0),
    { change },
  );
}

function riverPlan(net: Network, from: Place, to: Place): Plan | NoPlan {
  const ghats = net.launch.ghats;
  let best: { r: number; back: boolean; d: number } | null = null;
  net.launch.routes.forEach((r, i) => {
    const [a, b] = [ghats[r.from]!, ghats[r.to]!].map((g) => ({ x: g.p[0], y: g.p[1] })) as [
      Place,
      Place,
    ];
    for (const back of [false, true]) {
      const [on, off] = back ? [b, a] : [a, b];
      const d1 = straight(from, on);
      const d2 = straight(to, off);
      if (d1 < REACH.launch && d2 < REACH.launch && (!best || d1 + d2 < best.d))
        best = { r: i, back, d: d1 + d2 };
    }
  });
  const pick = best as { r: number; back: boolean; d: number } | null;
  if (!pick) return { none: 'no-launch' };
  const r = net.launch.routes[pick.r]!;
  const [on, off] = pick.back ? [ghats[r.to]!, ghats[r.from]!] : [ghats[r.from]!, ghats[r.to]!];
  const line = net.launchLines[pick.r]!;
  const first = access(net, from, { x: on.p[0], y: on.p[1] });
  const last = access(net, { x: off.p[0], y: off.p[1] }, to);
  const km = r.d / 10;
  const leg: Leg = {
    kind: 'launch',
    km,
    from: on.name,
    to: off.name,
    line: pick.back ? reversed(line) : line,
  };
  return finish(
    'river',
    [...first.legs, leg, ...last.legs],
    km / SPEED.launch + first.hours + last.hours,
  );
}

export function planTrip(net: Network, mode: Mode, from: Place, to: Place): Plan | NoPlan {
  if (straight(from, to) < 0.3) return { none: 'same' };
  if (mode === 'rail') return railPlan(net, from, to);
  if (mode === 'river') return riverPlan(net, from, to);
  return roadPlan(net, from, to);
}
export const isPlan = (p: Plan | NoPlan): p is Plan => !('none' in p);

/** The two great bridges. Before them these crossings were ferries, and some still run. */
const BRIDGES = [
  { name: 'পদ্মা সেতু', at: toMapUnits(23.4435, 90.261) },
  { name: 'যমুনা সেতু', at: toMapUnits(24.3984, 89.778) },
];
export interface Bridge {
  name: string;
  /** Another way with a vehicle ferry instead, when it isn't absurdly longer. */
  ferry?: Plan;
}
/** Which great bridge a road trip crosses, and whether a ferry could replace it. */
export function bridgeOn(net: Network, trip: Plan, from: Place, to: Place): Bridge | null {
  if (trip.mode !== 'road') return null;
  for (const b of BRIDGES) {
    const [x, y] = b.at;
    if (!nearLine(trip.line, [{ x, y }], 1.5).length) continue;
    const other = roadPlan(net, from, to, snap(net.road, { x, y }).link);
    const fits =
      isPlan(other) &&
      other.legs.some((l) => l.kind === 'ferry') &&
      other.hours[0] < trip.hours[0] * 1.7 + 0.5;
    return fits ? { name: b.name, ferry: other } : { name: b.name };
  }
  return null;
}

/** Closest approach of the line to a point, in km (used for "centres near this route"). */
export function nearLine(line: Float32Array, points: readonly Place[], km: number): number[] {
  const r = km / KM_PER_UNIT;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < line.length; i += 2) {
    x0 = Math.min(x0, line[i]!);
    x1 = Math.max(x1, line[i]!);
    y0 = Math.min(y0, line[i + 1]!);
    y1 = Math.max(y1, line[i + 1]!);
  }
  const out: number[] = [];
  points.forEach((p, n) => {
    if (p.x < x0 - r || p.x > x1 + r || p.y < y0 - r || p.y > y1 + r) return;
    for (let i = 2; i < line.length; i += 2) {
      const ax = line[i - 2]!;
      const ay = line[i - 1]!;
      const dx = line[i]! - ax;
      const dy = line[i + 1]! - ay;
      const L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / L)) : 0;
      if (Math.hypot(p.x - ax - t * dx, p.y - ay - t * dy) < r) {
        out.push(n);
        return;
      }
    }
  });
  return out;
}
