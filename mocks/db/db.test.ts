// The mock db, cursors and the injection syntax (pure units; the HTTP behaviour is covered by
// tests/contract/mock-api.test.ts and tests/mock-api/).
import { describe, expect, it } from 'vitest';
import {
  parseDelay,
  parseFailRules,
  parseFailWith,
  pathMatches,
  describeInjectConfig,
  emptyConfig,
  InjectSyntaxError,
  pickDelay,
} from '../core/inject.ts';
import {
  authorizationFor,
  createDb,
  decodeCursor,
  encodeCursor,
  FILES,
  paginate,
  parseLimit,
  PERSONA_IDS,
  PERSONAS,
  personaFromAuthorization,
} from './index.ts';

describe('createDb', () => {
  it('knows the 64 districts from the manifest', () => {
    const db = createDb();
    expect(db.districtIds()).toHaveLength(64);
    expect(db.isDistrict('82')).toBe(true);
    expect(db.isDistrict('00')).toBe(false);
    expect(db.has(FILES.core('82'))).toBe(true);
    expect(db.has(FILES.chapter('01', 'brac'))).toBe(false);
  });

  it('loads a fixture once, keeps changes as state, and reset() goes back', async () => {
    const db = createDb();
    const a = await db.doc<{ tagline: unknown }>(FILES.core('82'));
    expect(a).not.toBeNull();
    if (!a) return;
    const original = a.tagline;
    a.tagline = { bn: 'বদলানো', en: null };
    expect((await db.doc<{ tagline: unknown }>(FILES.core('82')))?.tagline).toEqual({
      bn: 'বদলানো',
      en: null,
    });
    db.reset();
    expect((await db.doc<{ tagline: unknown }>(FILES.core('82')))?.tagline).toEqual(original);
    expect(await db.doc('no/such.json')).toBeNull();
  });

  it('keeps preferences per persona and collections until reset', () => {
    const db = createDb();
    expect(db.updatePrefs('staff', { theme: 'dark' })).toEqual({
      ...PERSONAS.staff.prefs,
      theme: 'dark',
    });
    expect(db.prefs('admin')).toEqual(PERSONAS.admin.prefs);
    const list = db.collection('submissions', () => [1]);
    list.push(2);
    expect(db.collection('submissions', () => [])).toEqual([1, 2]);
    const gen = db.generation;
    db.reset();
    expect(db.generation).toBe(gen + 1);
    expect(db.prefs('staff')).toEqual(PERSONAS.staff.prefs);
    expect(db.collection('submissions', () => [])).toEqual([]);
  });
});

describe('personas', () => {
  it('maps mock bearer tokens to personas and nothing else', () => {
    for (const id of PERSONA_IDS) expect(personaFromAuthorization(authorizationFor(id))).toBe(id);
    expect(personaFromAuthorization('bearer mock.staff')).toBe('staff');
    expect(personaFromAuthorization('Bearer mock.root')).toBeNull();
    expect(personaFromAuthorization('Basic mock.staff')).toBeNull();
    expect(personaFromAuthorization('Bearer eyJhbGciOi')).toBeNull();
    expect(personaFromAuthorization(null)).toBeNull();
  });

  it('only no-access lacks directory access', () => {
    expect(PERSONA_IDS.filter((id) => !PERSONAS[id].access)).toEqual(['no-access']);
  });
});

describe('pagination', () => {
  const all = ['a', 'b', 'c', 'd', 'e'];
  const key = (s: string) => s;

  it('pages with opaque cursors that survive new items at the top', () => {
    const first = paginate(all, { limit: 2, cursor: null }, key);
    expect(first?.page).toEqual({ items: ['a', 'b'], next_cursor: encodeCursor('b'), total: 5 });
    const grown = ['z', ...all];
    const next = paginate(grown, { limit: 2, cursor: first?.page.next_cursor ?? null }, key);
    expect(next?.page.items).toEqual(['c', 'd']);
    expect(next?.start).toBe(3);
    const last = paginate(all, { limit: 2, cursor: encodeCursor('d') }, key);
    expect(last?.page).toEqual({ items: ['e'], next_cursor: null, total: 5 });
  });

  it('rejects cursors that are not ours or name a missing item', () => {
    expect(decodeCursor('not base64!')).toBeNull();
    expect(decodeCursor(btoa('x:y'))).toBeNull();
    expect(paginate(all, { limit: 2, cursor: encodeCursor('q') }, key)).toBeNull();
  });

  it('limit is 1–50', () => {
    expect(parseLimit(null)).toBeNull();
    expect(parseLimit('12')).toBe(12);
    for (const bad of ['0', '51', '-1', '1.5', 'ten', '']) expect(parseLimit(bad)).toBeNaN();
  });
});

describe('injection syntax', () => {
  it('delays', () => {
    expect(parseDelay('800')).toEqual([800, 800]);
    expect(parseDelay('300-1500')).toEqual([300, 1500]);
    expect(parseDelay('real')).toEqual([100, 400]);
    expect(parseDelay('0')).toBeNull();
    expect(pickDelay([300, 1500], () => 0.5)).toBe(900);
    for (const bad of ['fast', '900-100', '70000']) {
      expect(() => parseDelay(bad)).toThrow(InjectSyntaxError);
    }
  });

  it('failures: status, error code or network', () => {
    expect(parseFailWith('503')).toEqual({
      kind: 'status',
      status: 503,
      code: 'service_unavailable',
    });
    expect(parseFailWith('version_conflict')).toEqual({
      kind: 'status',
      status: 409,
      code: 'version_conflict',
    });
    expect(parseFailWith('offline')).toEqual({ kind: 'network' });
    expect(() => parseFailWith('timeout')).toThrow(InjectSyntaxError);
  });

  it('rules with methods, wildcards and counts round-trip through describe', () => {
    const rules = parseFailRules('GET /districts/*/chapters/brac=503x2; /api/v1/me/**=network');
    expect(rules).toEqual([
      {
        method: 'GET',
        path: '/districts/*/chapters/brac',
        with: { kind: 'status', status: 503, code: 'service_unavailable' },
        times: 2,
      },
      { method: null, path: '/me/**', with: { kind: 'network' }, times: null },
    ]);
    expect(pathMatches('/districts/*/chapters/brac', '/districts/82/chapters/brac')).toBe(true);
    expect(pathMatches('/districts/*/chapters/brac', '/districts/82/chapters/visit')).toBe(false);
    expect(pathMatches('/me/**', '/me/footprint/82')).toBe(true);
    const described = describeInjectConfig({ ...emptyConfig(), fail: rules });
    expect(parseFailRules(described.fail)).toEqual(rules);
    expect(() => parseFailRules('FETCH /me=503')).toThrow(InjectSyntaxError);
    expect(() => parseFailRules('/me')).toThrow(InjectSyntaxError);
  });
});
