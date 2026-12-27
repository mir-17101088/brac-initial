// The atlas app's endpoints (api/paths/atlas.yaml) plus /me/footprint, answered from
// mocks/fixtures/atlas/. This file is the reference for the real back end: the game rules, the
// weekly reset and what each reply contains are all here. In the browser demo the user's own
// state is kept in localStorage so that a reload doesn't lose stamps or today's game.
import type { Schema } from '../../src/api/types.ts';
import { db } from '../db/index.ts';
import {
  districtParam,
  json,
  MockProblem,
  noContent,
  queryOne,
  readJson,
  route,
} from '../core/kit.ts';

type Atlas = Schema<'Atlas'>;
type Point = Schema<'ServicePoint'>;
type Round = Schema<'GameRound'>;
type Board = Schema<'GameBoard'>;
type Correction = Schema<'Correction'>;
interface Clue {
  district_id: string;
  clues: string[];
  fact: string;
}

const file = import.meta.glob<unknown>('../fixtures/atlas/**/*.json', { import: 'default' });
const cache = new Map<string, Promise<unknown>>();
function load<T>(name: string): Promise<T | null> {
  const get = file[`../fixtures/atlas/${name}`];
  if (!get) return Promise.resolve(null);
  let p = cache.get(name);
  if (!p) cache.set(name, (p = get()));
  return p as Promise<T>;
}
const must = async <T>(name: string): Promise<T> => {
  const v = await load<T>(name);
  if (!v) throw new MockProblem(404, 'not_found');
  return v;
};

/* ---------- the signed-in user's own state ---------- */
interface Play {
  step: number;
  wrong: string[];
  status: Round['status'];
  points: number;
}
interface Mine {
  visits: Record<string, string>;
  rounds: Record<string, Play>;
  practice: number;
  weeks: Record<string, Record<string, number>>;
  hidden: boolean;
  corrections: Correction[];
}
const KEY = 'bd.demo.atlas';
const SEED: Mine = {
  // Sample visits so that the album isn't empty in a demo.
  visits: Object.fromEntries(
    ['29', '26', '56', '50', '41'].map((id) => [id, '2026-12-01T10:00:00+06:00']),
  ),
  rounds: {},
  practice: 0,
  weeks: {},
  hidden: false,
  corrections: [],
};
const disk = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
const mine = () =>
  db.collection<Mine>('atlas', () => {
    const copy = JSON.parse(JSON.stringify(SEED)) as Mine;
    try {
      return { ...copy, ...(JSON.parse(disk()?.getItem(KEY) ?? '{}') as Partial<Mine>) };
    } catch {
      return copy;
    }
  });
const keep = () => {
  try {
    disk()?.setItem(KEY, JSON.stringify(mine()));
  } catch {
    // Private mode or a full disk: the demo simply forgets on reload.
  }
};

/* ---------- the clue game ---------- */
const DAY = 86_400_000;
/** Days since 1970 in Dhaka (UTC+6): the round changes at midnight there. */
const today = () => Math.floor((Date.now() + 6 * 3_600_000) / DAY);
const isoDay = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
/** The Sunday that starts the week of day n (day 3 was Sunday 4 January 1970). */
const sunday = (n: number) => n - ((((n - 3) % 7) + 7) % 7);

const fresh = (): Play => ({ step: 0, wrong: [], status: 'open', points: 0 });
/** Round ids: `d<day>` for the daily round, `p<n>` for the nth practice round. */
async function clueOf(id: string): Promise<Clue> {
  const list = await must<Clue[]>('clues.json');
  const m = /^([dp])(\d+)$/.exec(id);
  if (!m) throw new MockProblem(404, 'not_found');
  const n = m[1] === 'd' ? Number(m[2]) : today() + Number(m[2]);
  return list[n % list.length]!;
}
/** How many districts stay lit after each clue; the answer is inside but not in the middle. */
const LIT = [64, 32, 16, 8, 4];
function litArea(atlas: Atlas, answer: string, step: number): string[] {
  const t = atlas.districts.find((d) => d.id === answer)!;
  const n = Number(answer);
  const cx = t.label[0]! + ((n % 7) - 3) * 14;
  const cy = t.label[1]! + ((n % 5) - 2) * 14;
  const far = (d: Atlas['districts'][number]) => Math.hypot(d.label[0]! - cx, d.label[1]! - cy);
  const ids = atlas.districts
    .slice()
    .sort((a, b) => far(a) - far(b))
    .slice(0, LIT[step])
    .map((d) => d.id);
  if (!ids.includes(answer)) ids[ids.length - 1] = answer;
  return ids;
}
async function roundOf(id: string): Promise<Round> {
  const [atlas, clue] = await Promise.all([must<Atlas>('atlas.json'), clueOf(id)]);
  const p = mine().rounds[id] ?? fresh();
  const over = p.status !== 'open';
  const outline = atlas.districts.find((d) => d.id === clue.district_id)!.mark;
  return {
    id,
    kind: id.startsWith('d') ? 'daily' : 'practice',
    date: isoDay(today()),
    clues: clue.clues.slice(0, over ? 4 : p.step + 1),
    clue_count: 5,
    points_now: over ? 0 : 5 - p.step,
    area: over ? [clue.district_id] : litArea(atlas, clue.district_id, p.step),
    wrong: p.wrong,
    outline: p.step === 4 || over ? outline : null,
    status: p.status,
    answer: over ? { district_id: clue.district_id, fact: clue.fact, points: p.points } : null,
  };
}
async function guess(id: string, district: string | null): Promise<Round> {
  const clue = await clueOf(id);
  const me = mine();
  const p = me.rounds[id] ?? fresh();
  if (p.status === 'open') {
    if (district === clue.district_id) {
      p.status = 'solved';
      p.points = 5 - p.step;
    } else {
      if (district && !p.wrong.includes(district)) p.wrong.push(district);
      if (p.step === 4) p.status = 'missed';
      else p.step++;
    }
    me.rounds[id] = p;
    if (p.status !== 'open' && id.startsWith('d')) {
      const day = Number(id.slice(1));
      const week = (me.weeks[String(sunday(day))] ??= {});
      week[id] = p.points;
    }
    keep();
  }
  return roundOf(id);
}
/** Demo names and scores, shown with a "নমুনা" label (sample: true). */
const SAMPLE = [23, 21, 21, 19, 18, 16, 15, 13, 12, 10, 8, 7];
const digits = (n: number) => String(n).replace(/\d/g, (c) => '০১২৩৪৫৬৭৮৯'[Number(c)]!);
function board(): Board {
  const me = mine();
  const start = sunday(today());
  const week = me.weeks[String(start)];
  const rows = SAMPLE.map((points, i) => ({
    rank: 0,
    name: `সহকর্মী ${digits(i + 1)}`,
    points,
    me: false,
  }));
  if (week)
    rows.push({
      rank: 0,
      name: me.hidden ? 'নাম গোপন (আপনি)' : 'আপনি',
      points: Object.values(week).reduce((a, b) => a + b, 0),
      me: true,
    });
  rows.sort((a, b) => b.points - a.points || Number(b.me) - Number(a.me));
  rows.forEach((r, i) => {
    r.rank = i && rows[i - 1]!.points === r.points ? rows[i - 1]!.rank : i + 1; // ties share a place
  });
  return {
    week_start: isoDay(start),
    sample: true,
    hidden: me.hidden,
    rows: rows.slice(0, 10),
    me: rows.find((r) => r.me) ?? null,
  };
}

/* ---------- searching names ---------- */
const plain = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const points = () => must<Point[]>('service-points.json');
const footprint = (): Schema<'Footprint'> => {
  const visits = Object.entries(mine().visits)
    .map(([district_id, marked_at]) => ({ district_id, marked_at, source: 'self' as const }))
    .sort((a, b) => b.marked_at.localeCompare(a.marked_at));
  return { visibility: 'private', count: visits.length, visits };
};

const invalid = (field: string) =>
  new MockProblem(422, 'validation_failed', {
    errors: [
      {
        field,
        code: 'invalid_value' as const,
        message: { bn: 'এই তথ্যটি আবার দেখুন', en: 'Check this value' },
      },
    ],
  });

export const handlers = [
  route('get', '/atlas', {}, async (ctx) => json(ctx, await must<Atlas>('atlas.json'))),
  route('get', '/service-points/map', {}, async (ctx) => {
    const rows = (await points())
      .filter((p) => p.position !== 'unknown')
      .map((p) => [p.id, p.district_id, p.type, p.x, p.y, p.position === 'approximate' ? 1 : 0]);
    return json(ctx, { fields: ['id', 'district_id', 'type', 'x', 'y', 'approximate'], rows });
  }),
  route('get', '/service-points/search', { query: ['q'] }, async (ctx) => {
    const q = plain(queryOne(ctx, 'q') ?? '');
    if (q.length < 2) return json(ctx, { items: [] });
    const atlas = await must<Atlas>('atlas.json');
    const type = new Map(atlas.point_types.map((t) => [t.id, plain(t.name)]));
    // Names are in English; people type Bangla. So the Bangla area and the kind of office count too:
    // সাভার, আড়ং. A match in the name comes first, then the area, then the kind.
    const rank = (p: Point) => {
      if ((p.code && plain(p.code) === q) || plain(p.name).startsWith(q)) return 0;
      if (plain(p.name).includes(q)) return 1;
      if (plain(p.area ?? '').startsWith(q) || plain(p.upazila).startsWith(q)) return 2;
      return q.length > 2 && type.get(p.type)?.includes(q) ? 3 : 9;
    };
    const items = (await points())
      .map((p) => ({ p, r: rank(p) }))
      .filter((x) => x.r < 9)
      .sort((a, b) => a.r - b.r)
      .slice(0, 20)
      .map((x) => x.p);
    return json(ctx, { items });
  }),
  route('get', '/service-points/:id', {}, async (ctx) => {
    const p = (await points()).find((x) => x.id === ctx.params.id);
    if (!p) throw new MockProblem(404, 'not_found');
    return json(ctx, p);
  }),
  route('get', '/districts/:district_id/service-points', {}, async (ctx) => {
    const id = districtParam(ctx.params.district_id);
    return json(ctx, { items: (await points()).filter((p) => p.district_id === id) });
  }),
  route('get', '/districts/:district_id/guide', {}, async (ctx) =>
    json(ctx, await must(`guides/${districtParam(ctx.params.district_id)}.json`)),
  ),

  route('get', '/game/today', {}, async (ctx) =>
    json(ctx, await roundOf(`d${today()}`), { etag: false }),
  ),
  route('post', '/game/rounds', {}, async (ctx) => {
    const me = mine();
    me.practice++;
    const id = `p${me.practice}`;
    me.rounds[id] = fresh();
    keep();
    return json(ctx, await roundOf(id), { status: 201 });
  }),
  route('post', '/game/rounds/:id/guesses', {}, async (ctx) => {
    const body = (await readJson(ctx)) as Schema<'GameGuess'>;
    const id = body?.district_id ?? null;
    if (id !== null && !db.isDistrict(id)) throw invalid('district_id');
    return json(ctx, await guess(ctx.params.id ?? '', id));
  }),
  route('get', '/game/board', {}, (ctx) => json(ctx, board(), { etag: false })),
  route('put', '/game/board', {}, async (ctx) => {
    const body = (await readJson(ctx)) as Schema<'BoardVisibility'>;
    if (typeof body?.hidden !== 'boolean') throw invalid('hidden');
    mine().hidden = body.hidden;
    keep();
    return json(ctx, board());
  }),

  route('get', '/me/footprint', { auth: 'footprint.manage_own' }, (ctx) =>
    json(ctx, footprint(), { etag: false }),
  ),
  route('put', '/me/footprint/:district_id', { auth: 'footprint.manage_own' }, async (ctx) => {
    const id = districtParam(ctx.params.district_id);
    const body = (await readJson(ctx)) as Schema<'FootprintMark'>;
    mine().visits[id] = body.marked_at;
    keep();
    return json(ctx, { district_id: id, marked_at: body.marked_at, source: 'self' });
  }),
  route(
    'delete',
    '/me/footprint/:district_id',
    { auth: 'footprint.manage_own', query: ['marked_at'] },
    (ctx) => {
      delete mine().visits[districtParam(ctx.params.district_id)];
      keep();
      return noContent(ctx);
    },
  ),

  route('get', '/me/corrections', { auth: 'submission.read_own' }, (ctx) =>
    json(ctx, { items: mine().corrections }, { etag: false }),
  ),
  route('post', '/me/corrections', { auth: 'submission.create' }, async (ctx) => {
    const b = (await readJson(ctx)) as Schema<'CorrectionCreate'>;
    if (!b?.text || b.text.trim().length < 3) throw invalid('text');
    if (!db.isDistrict(b.district_id)) throw invalid('district_id');
    const item: Correction = {
      id: `cor_${mine().corrections.length + 1}`,
      district_id: b.district_id,
      section: b.section,
      text: b.text.trim(),
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    mine().corrections.unshift(item);
    keep();
    return json(ctx, item, { status: 201 });
  }),
];
