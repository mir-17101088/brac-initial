// @vitest-environment node
// Node's own fetch/Request (as in client.test.ts). SHOW_PENDING is read once at import, so the
// demo-build cases stub the env, reset the module registry and import the modules afresh.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isContentComing } from './adapters/district.ts';
import * as prod from './pending.ts';

type Pending = typeof import('./pending.ts');
type Client = typeof import('./client.ts');

async function demoBuild(): Promise<{ pending: Pending; client: Client }> {
  vi.stubEnv('VITE_SHOW_PENDING', '1');
  vi.resetModules();
  const pending = await import('./pending.ts');
  const client = await import('./client.ts');
  return { pending, client };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('parsePendingHeader', () => {
  it('reads comma-separated kind:pointer items', () => {
    expect(
      prod.parsePendingHeader('district-content:/tagline, photo:/hero_image,derived:/items/0/x'),
    ).toEqual([
      { kind: 'district-content', pointer: '/tagline' },
      { kind: 'photo', pointer: '/hero_image' },
      { kind: 'derived', pointer: '/items/0/x' },
    ]);
  });

  it('skips unknown kinds and malformed items, and takes an empty or missing header', () => {
    expect(prod.parsePendingHeader('translation:/name/en, photo, :/x, url:x, pdf:/a/file')).toEqual(
      [{ kind: 'pdf', pointer: '/a/file' }],
    );
    expect(prod.parsePendingHeader('')).toEqual([]);
    expect(prod.parsePendingHeader(null)).toEqual([]);
    expect(prod.parsePendingHeader(undefined)).toEqual([]);
  });

  it('accepts the whole-document pointer', () => {
    expect(prod.parsePendingHeader('derived:')).toEqual([{ kind: 'derived', pointer: '' }]);
  });
});

describe('outside demo builds (VITE_SHOW_PENDING unset)', () => {
  it('marks nothing and adds no props or class', () => {
    expect(prod.SHOW_PENDING).toBe(false);
    const body = { tagline: null, hero_image: null };
    prod.notePending(body, 'district-content:/tagline, photo:/hero_image');
    expect(prod.pendingKind(body, 'tagline')).toBeNull();
    expect(prod.pendingProps(body, 'tagline')).toEqual({});
    expect(prod.pendingProps(body, 'tagline', 'x')).toEqual({ className: 'x' });
    const doc = { documentElement: { classList: new Set<string>() } };
    prod.initPendingMarkers(doc as unknown as Document);
    expect(doc.documentElement.classList.size).toBe(0);
  });

  it('the ApiClient ignores the header', async () => {
    const { createApiClient } = await import('./client.ts');
    const { pendingKind } = await import('./pending.ts');
    const body = { id: '01', tagline: null };
    const api = createApiClient({
      baseUrl: 'https://app.test/api/v1',
      fetch: () =>
        Promise.resolve(
          new Response(JSON.stringify(body), {
            headers: { 'Content-Type': 'application/json', 'X-Demo-Pending': 'url:/id' },
          }),
        ),
    });
    const data = (await api.get('/districts/{district_id}', {
      params: { path: { district_id: '01' } },
    })) as object;
    expect(pendingKind(data, 'id')).toBeNull();
  });
});

describe('in demo builds (VITE_SHOW_PENDING=1)', () => {
  it('marks the key on its parent, and an object value itself', async () => {
    const { pending } = await demoBuild();
    expect(pending.SHOW_PENDING).toBe(true);
    const photo = { id: 'img_x' };
    const body = {
      tagline: null,
      hero_image: null,
      items: [{ photo, posting: { bn: 'x', en: null } }],
      'a/b': { '~c': 1 },
    };
    pending.notePending(
      body,
      'district-content:/tagline, photo:/hero_image, photo:/items/0/photo, derived:/items/0/posting, url:/a~1b/~0c',
    );
    expect(pending.pendingKind(body, 'tagline')).toBe('district-content');
    expect(pending.pendingKind(body, 'hero_image')).toBe('photo');
    expect(pending.pendingKind(body.items[0], 'photo')).toBe('photo');
    expect(pending.pendingKind(photo)).toBe('photo');
    expect(pending.pendingKind(body.items[0]?.posting)).toBe('derived');
    expect(pending.pendingKind(body['a/b'], '~c')).toBe('url');
    expect(pending.pendingKind(body, 'items')).toBeNull();
    expect(pending.pendingKind(body)).toBeNull();
  });

  it('marks array items by index and the whole body with the empty pointer', async () => {
    const { pending } = await demoBuild();
    const body = { list: [{ a: 1 }, { a: 2 }] };
    pending.notePending(body, 'pdf:/list/1, derived:');
    expect(pending.pendingKind(body.list, 1)).toBe('pdf');
    expect(pending.pendingKind(body.list, '1')).toBe('pdf');
    expect(pending.pendingKind(body.list[1])).toBe('pdf');
    expect(pending.pendingKind(body.list[0])).toBeNull();
    expect(pending.pendingKind(body)).toBe('derived');
  });

  it('ignores pointers that do not resolve, and non-object bodies', async () => {
    const { pending } = await demoBuild();
    const body = { a: { b: 1 } };
    pending.notePending(body, 'url:/x/y, url:/a/c, url:/a/b/c');
    expect(pending.pendingKind(body, 'x')).toBeNull();
    expect(pending.pendingKind(body.a, 'c')).toBeNull();
    expect(() => pending.notePending('text', 'url:/x')).not.toThrow();
    expect(() => pending.notePending(null, 'url:/x')).not.toThrow();
    expect(pending.pendingKind(null, 'x')).toBeNull();
  });

  it('pendingProps adds class and kind, merged with className', async () => {
    const { pending } = await demoBuild();
    const body = { tagline: null, name: 'x' };
    pending.notePending(body, 'district-content:/tagline');
    expect(pending.pendingProps(body, 'tagline')).toEqual({
      className: 'pending',
      'data-pending': 'district-content',
    });
    expect(pending.pendingProps(body, 'tagline', 'disp')).toEqual({
      className: 'disp pending',
      'data-pending': 'district-content',
    });
    expect(pending.pendingProps(body, 'name', 'disp')).toEqual({ className: 'disp' });
    expect(pending.pendingProps(body, 'name')).toEqual({});
  });

  it('initPendingMarkers sets html.show-pending', async () => {
    const { pending } = await demoBuild();
    const doc = { documentElement: { classList: new Set<string>() } };
    pending.initPendingMarkers(doc as unknown as Document);
    expect([...doc.documentElement.classList]).toEqual(['show-pending']);
  });

  it('the ApiClient notes X-Demo-Pending on a 2xx body', async () => {
    const { pending, client } = await demoBuild();
    const core = { id: '01', tagline: null, hero_image: null };
    const api = client.createApiClient({
      baseUrl: 'https://app.test/api/v1',
      fetch: () =>
        Promise.resolve(
          new Response(JSON.stringify(core), {
            headers: {
              'Content-Type': 'application/json',
              'X-Demo-Pending': 'district-content:/tagline, photo:/hero_image',
            },
          }),
        ),
    });
    const data = (await api.get('/districts/{district_id}', {
      params: { path: { district_id: '01' } },
    })) as object;
    expect(pending.pendingKind(data, 'tagline')).toBe('district-content');
    expect(pending.pendingProps(data, 'hero_image')['data-pending']).toBe('photo');
  });
});

describe('isContentComing (CR-5)', () => {
  const chapters = (has: boolean[]) =>
    (['district', 'brac', 'context', 'visit'] as const).map((id, i) => ({
      id,
      has_content: has[i] ?? false,
      updated_at: '2026-09-23T19:38:00+06:00',
    }));

  it('is true only with a null tagline and no chapter content', () => {
    expect(isContentComing({ tagline: null, chapters: chapters([]) })).toBe(true);
    expect(isContentComing({ tagline: null, chapters: chapters([false, true]) })).toBe(false);
    expect(
      isContentComing({ tagline: { bn: 'পদ্মাকূলের ঐতিহ্য', en: null }, chapters: chapters([]) }),
    ).toBe(false);
    expect(
      isContentComing({
        tagline: { bn: 'পদ্মাকূলের ঐতিহ্য', en: null },
        chapters: chapters([true, true, true, true]),
      }),
    ).toBe(false);
  });
});
