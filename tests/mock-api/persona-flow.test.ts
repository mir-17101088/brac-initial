// @vitest-environment node
// End to end through the real pieces, no fakes in between: the F5 mock auth adapter signs in
// as a persona → the session controller → createApiClient → MSW (mocks/node.ts) → GET /me →
// src/permissions' parseGrants/can. Also keeps the two persona lists (src/auth for the picker,
// mocks/db for the server) in step. Window is stubbed with in-memory storages, as in
// src/auth/integration.test.ts (Node's fetch and AbortController throughout).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient, isApiError, type Me } from '../../src/api/index.ts';
import { createMockAdapter } from '../../src/auth/adapters/mock.ts';
import {
  MOCK_TOKEN_PREFIX as AUTH_PREFIX,
  PERSONAS as AUTH_PERSONAS,
  personaFromToken,
} from '../../src/auth/adapters/personas.ts';
import { createAuthSession } from '../../src/auth/session.ts';
import { fakeBrowser, fakeChannel, memoryStorage } from '../../src/auth/test-utils.ts';
import type { AuthProvider } from '../../src/auth/types.ts';
import { can, parseGrants } from '../../src/permissions/capabilities.ts';
import {
  MOCK_TOKEN_PREFIX,
  personaFromAuthorization,
  type PersonaId,
} from '../../mocks/db/index.ts';
import { PERSONA_IDS, PERSONAS, useMockApi } from '../../mocks/node.ts';

useMockApi();

beforeEach(() => {
  vi.stubGlobal('window', { sessionStorage: memoryStorage(), localStorage: memoryStorage() });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Signs in through the mock adapter's callback, as the persona picker does. */
async function signIn(persona: PersonaId | null) {
  const b = fakeBrowser(persona ? `/auth/callback?persona=${persona}` : '/');
  const adapter = createMockAdapter({ browser: b });
  const auth = createAuthSession({
    kind: 'mock',
    load: () => Promise.resolve<AuthProvider>(adapter),
    channel: fakeChannel(),
    navigate: vi.fn(),
  });
  const onExpired = vi.fn();
  auth.onExpired(onExpired);
  const api = createApiClient({
    baseUrl: 'https://app.test/api/v1',
    auth: auth.apiAuth,
    getLang: () => 'bn',
    isOnline: () => true,
    sleep: () => Promise.resolve(),
  });
  await auth.ready;
  return { adapter, auth, api, onExpired };
}

describe('persona lists', () => {
  it('src/auth (picker) and mocks/db (server) name the same personas and token format', () => {
    expect(AUTH_PERSONAS.map((p) => p.id)).toEqual([...PERSONA_IDS]);
    expect(AUTH_PREFIX).toBe(MOCK_TOKEN_PREFIX);
    for (const id of PERSONA_IDS) {
      const token = `${AUTH_PREFIX}${id}`;
      expect(personaFromToken(token)).toBe(id);
      expect(personaFromAuthorization(`Bearer ${token}`)).toBe(id);
    }
  });
});

describe('sign in as a persona → /me → permissions', () => {
  it('staff: reads content and public/staff documents, nothing more', async () => {
    const { api, auth } = await signIn('staff');
    expect(auth.getSnapshot()).toMatchObject({ status: 'signed-in', sub: 'mock:staff' });
    const me: Me = await api.get('/me');
    expect(me.user.id).toBe(PERSONAS.staff.user.id);
    const g = parseGrants(me.capabilities);
    expect(can(g, 'content.read')).toBe(true);
    expect(can(g, 'doc.download', { tier: 'staff' })).toBe(true);
    expect(can(g, 'doc.download', { tier: 'restricted' })).toBe(false);
    expect(can(g, 'review.read')).toBe(false);
    expect(can(g, 'home.curate')).toBe(false);
  });

  it('district editor: reviews Rajbari only', async () => {
    const { api } = await signIn('district-editor');
    const g = parseGrants((await api.get('/me')).capabilities);
    expect(can(g, 'review.decide', { districtId: '82' })).toBe(true);
    expect(can(g, 'review.decide', { districtId: '26' })).toBe(false);
    expect(can(g, 'content.edit', { districtId: '82' })).toBe(true);
  });

  it('moderator: every district, curation, no roles', async () => {
    const { api } = await signIn('moderator');
    const g = parseGrants((await api.get('/me')).capabilities);
    expect(can(g, 'review.decide', { districtId: '26' })).toBe(true);
    expect(can(g, 'home.curate')).toBe(true);
    expect(can(g, 'role.manage')).toBe(false);
  });

  it('admin: everything, restricted documents included', async () => {
    const { api } = await signIn('admin');
    const me = await api.get('/me');
    const g = parseGrants(me.capabilities);
    expect(can(g, 'doc.download', { tier: 'restricted' })).toBe(true);
    expect(can(g, 'role.manage')).toBe(true);
    expect(me.prefs.lang).toBe('en');
  });

  it('a persona reads content with its token; the preferences round-trip', async () => {
    const { api } = await signIn('district-editor');
    expect(
      (await api.get('/districts/{district_id}', { params: { path: { district_id: '82' } } })).slug,
    ).toBe('rajbari');
    const prefs = await api.patch('/me/prefs', { body: { lang: 'en' } });
    expect(prefs).toEqual({ ...PERSONAS['district-editor'].prefs, lang: 'en' });
    expect((await api.get('/me')).prefs.lang).toBe('en');
  });

  it('no access: /me is 403 account_not_permitted, content 403 forbidden', async () => {
    const { api } = await signIn('no-access');
    const e = await api.get('/me').catch((err: unknown) => err);
    expect(isApiError(e) && e.status === 403 && e.code === 'account_not_permitted').toBe(true);
    expect(isApiError(e) && e.userMessage.bn).toBe('এই অ্যাকাউন্টে ডিরেক্টরি ব্যবহারের অনুমতি নেই');
    const home = await api.get('/home').catch((err: unknown) => err);
    expect(isApiError(home) && home.status === 403 && home.code === 'forbidden').toBe(true);
  });

  it('signed out (no token): 401 unauthenticated', async () => {
    const { api, auth } = await signIn(null);
    expect(auth.getSnapshot().status).toBe('signed-out');
    const e = await api.get('/me').catch((err: unknown) => err);
    expect(isApiError(e) && e.status === 401 && e.code === 'unauthenticated').toBe(true);
  });

  it('an expired token renews silently and the request replays against the mock API', async () => {
    const { adapter, api, onExpired } = await signIn('staff');
    adapter.expireNow();
    expect((await api.get('/me')).user.id).toBe(PERSONAS.staff.user.id);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('a forced 503 is retried by the client and then succeeds', async () => {
    const { api } = await signIn('staff');
    await fetch('https://app.test/__mock/config', {
      method: 'PUT',
      body: JSON.stringify({ fail: 'GET /home=503x1' }),
    });
    expect((await api.get('/home')).featured_district).toBeDefined();
  });
});
