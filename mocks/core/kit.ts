// The request kit every mock handler is built with (core and feature handlers alike), so the
// mock API behaves like the contract's server (api/openapi.yaml, API-CONTRACT §3–§7) in one place:
//
//   export const handlers = [
//     route('get', '/stories', { query: ['district_id', 'type', 'limit', 'cursor'] }, async (ctx) => {
//       const all = (await db.doc<StoryPage>(FILES.stories('82')))?.items ?? [];
//       const { page, picked } = paginateQuery(ctx, all, (s) => s.id);
//       return json(ctx, page, { pending: pagePending(FILES.stories('82'), picked) });
//     }),
//   ];
//
// What route() does for each request, in order:
//   1. request id: echoes a sane X-Request-Id, else makes a UUID v4; every response carries it;
//   2. injection (mocks/core/inject.ts): delay, then a forced failure (per request through
//      `__delay`/`__fail` or X-Mock-Delay/X-Mock-Fail, else the run-time config);
//   3. auth: `Authorization: Bearer mock.<persona>` → persona, then the route's grant;
//   4. query: unknown parameters → 400 unknown_parameter;
//   5. POST with Idempotency-Key: same key + same body → the stored response, different body →
//      422 idempotency_key_reused;
//   6. the resolver. A thrown MockProblem becomes its problem+json; anything else a 500.
import { http, HttpResponse, type HttpHandler } from 'msw';
import { codeForStatus } from '../../src/api/errors.ts';
import { CAPABILITY_SCOPE, type Capability } from '../../src/api/generated/capabilities.ts';
import type { ServerErrorCode } from '../../src/api/generated/errors.ts';
import type { Schema } from '../../src/api/types.ts';
import { uuidv4 } from '../../src/api/uuid.ts';
import { demoPendingHeaders, demoPendingValue, DEMO_PENDING_HEADER } from '../demo-pending.ts';
import {
  db,
  decodeCursor,
  DEFAULT_LIMIT,
  paginate,
  parseLimit,
  PERSONAS,
  personaFromAuthorization,
  type Page,
  type Persona,
} from '../db/index.ts';
import {
  configuredDelay,
  InjectSyntaxError,
  parseDelay,
  parseFailWith,
  pickDelay,
  takeConfiguredFailure,
  type FailWith,
} from './inject.ts';

/** Every API route lives under this prefix, on any origin (browser, node, HTTP server). */
export const API_PREFIX = '/api/v1';
export const API_PATTERN = `*${API_PREFIX}`;

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/**
 * Who may call a route. "public": anyone (persona resolved when a token is sent). "session":
 * any signed-in account with directory access (/me). A capability: a signed-in account
 * holding it; district- and tier-scoped ones match any district or tier here, and the
 * resolver narrows with `requireCan(ctx, action, { districtId })`.
 */
export type RouteAuth = 'public' | 'session' | Capability;

export interface RouteOptions {
  /** Default "content.read" (every published-content read, API-CONTRACT §6). */
  auth?: RouteAuth;
  /** Allowed query parameters; anything else is 400 unknown_parameter. Default none. */
  query?: readonly string[];
}

export interface MockContext {
  readonly request: Request;
  readonly url: URL;
  /** Upper case. */
  readonly method: string;
  /** Path relative to /api/v1, e.g. "/districts/82". */
  readonly path: string;
  readonly params: Readonly<Record<string, string>>;
  readonly query: URLSearchParams;
  /** The caller, or null on a public route called without a token. */
  readonly persona: Persona | null;
  readonly requestId: string;
}

export type Resolver = (ctx: MockContext) => Response | Promise<Response>;

// ---- Problems ----------------------------------------------------------------------------

type LText200 = Schema<'LText200'>;
type FieldError = Schema<'FieldError'>;

export interface ProblemInit {
  /** Developer-facing; never PII. */
  detail?: string;
  message?: LText200;
  errors?: FieldError[];
  headers?: Record<string, string>;
}

/** Thrown by resolvers (and the kit) to answer with a problem+json. */
export class MockProblem extends Error {
  readonly status: number;
  readonly code: ServerErrorCode;
  readonly init: ProblemInit;

  constructor(
    status: number,
    code: ServerErrorCode = codeForStatus(status),
    init: ProblemInit = {},
  ) {
    super(`${status} ${code}${init.detail ? `: ${init.detail}` : ''}`);
    this.name = 'MockProblem';
    this.status = status;
    this.code = code;
    this.init = init;
  }
}

const TITLES: Readonly<Record<number, string>> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  410: 'Gone',
  413: 'Content Too Large',
  415: 'Unsupported Media Type',
  422: 'Unprocessable Content',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
};

/** Seconds sent in Retry-After / retry_after on 429 and 503 (short, so demos recover fast). */
export const RETRY_AFTER_S = 1;

/** RFC 9457 problem+json with `code` and `request_id` (api/schemas/common.yaml Problem). */
export function problem(
  requestId: string,
  status: number,
  code: ServerErrorCode = codeForStatus(status),
  init: ProblemInit = {},
): Response {
  const retry = status === 429 || status === 503;
  const body: Schema<'Problem'> = {
    type: 'about:blank',
    title: TITLES[status] ?? (status >= 500 ? 'Server Error' : 'Client Error'),
    status,
    code,
    ...(init.detail !== undefined ? { detail: init.detail } : {}),
    ...(init.message !== undefined ? { message: init.message } : {}),
    ...(init.errors !== undefined ? { errors: init.errors } : {}),
    ...(retry ? { retry_after: RETRY_AFTER_S } : {}),
    request_id: requestId,
  };
  const headers: Record<string, string> = {
    'Content-Type': 'application/problem+json',
    'Cache-Control': 'no-store',
    'X-Request-Id': requestId,
    ...(retry ? { 'Retry-After': String(RETRY_AFTER_S) } : {}),
    ...(status === 401 ? { 'WWW-Authenticate': 'Bearer' } : {}),
    ...init.headers,
  };
  return new Response(JSON.stringify(body), { status, headers });
}

const problemFrom = (requestId: string, p: MockProblem) =>
  problem(requestId, p.status, p.code, p.init);

// ---- Auth --------------------------------------------------------------------------------

export interface GrantScope {
  districtId?: string;
  tier?: string;
}

/**
 * Does the persona hold `action` for this scope? Same grammar as src/permissions
 * (api/capabilities.yaml): a district-scoped grant needs ":82" or ":*"; without a districtId
 * the question is "for any district"; a tier-scoped one likewise for tiers.
 */
export function personaCan(persona: Persona, action: Capability, scope: GrantScope = {}): boolean {
  if (!persona.access) return false;
  for (const grant of persona.capabilities) {
    const colon = grant.indexOf(':');
    if ((colon < 0 ? grant : grant.slice(0, colon)) !== action) continue;
    const q = colon < 0 ? undefined : grant.slice(colon + 1);
    switch (CAPABILITY_SCOPE[action]) {
      case 'none':
        if (q === undefined) return true;
        break;
      case 'district':
        if (
          q !== undefined &&
          (scope.districtId === undefined || q === '*' || q === scope.districtId)
        ) {
          return true;
        }
        break;
      case 'tier':
        if (q !== undefined && (scope.tier === undefined || q === scope.tier)) return true;
        break;
    }
  }
  return false;
}

/** Throws 401 without a signed-in persona, 403 forbidden without the grant. */
export function requireCan(ctx: MockContext, action: Capability, scope: GrantScope = {}): Persona {
  const persona = requirePersona(ctx);
  if (!personaCan(persona, action, scope)) {
    const what = scope.districtId
      ? ` for district ${scope.districtId}`
      : scope.tier
        ? ` for tier ${scope.tier}`
        : '';
    throw new MockProblem(403, 'forbidden', { detail: `Needs ${action}${what}.` });
  }
  return persona;
}

/** The signed-in persona, or a thrown 401. */
export function requirePersona(ctx: Pick<MockContext, 'persona'>): Persona {
  if (!ctx.persona) throw new MockProblem(401, 'unauthenticated');
  return ctx.persona;
}

/** The api/examples/errors.yaml message for a valid SSO account without directory access. */
export const ACCOUNT_NOT_PERMITTED_MESSAGE: LText200 = {
  bn: 'এই অ্যাকাউন্টে ডিরেক্টরি ব্যবহারের অনুমতি নেই',
  en: "This account doesn't have access to the directory",
};

function checkAuth(auth: RouteAuth, persona: Persona | null): void {
  if (auth === 'public') return;
  if (!persona) throw new MockProblem(401, 'unauthenticated');
  if (!persona.access) {
    throw auth === 'session'
      ? new MockProblem(403, 'account_not_permitted', { message: ACCOUNT_NOT_PERMITTED_MESSAGE })
      : new MockProblem(403, 'forbidden', { detail: 'The account has no directory access.' });
  }
  if (auth !== 'session' && !personaCan(persona, auth)) {
    throw new MockProblem(403, 'forbidden', { detail: `Needs ${auth}.` });
  }
}

// ---- Query parameters ----------------------------------------------------------------------

/** Per-request injection parameters, accepted on every route and never "unknown". */
export const INJECT_QUERY = ['__delay', '__fail'] as const;

function checkQuery(query: URLSearchParams, allowed: readonly string[]): void {
  for (const name of new Set(query.keys())) {
    if ((INJECT_QUERY as readonly string[]).includes(name) || allowed.includes(name)) continue;
    throw new MockProblem(400, 'unknown_parameter', {
      detail: `Unknown query parameter: ${name}.`,
    });
  }
}

/** One value of a single-valued query parameter (400 when repeated), or null. */
export function queryOne(ctx: MockContext, name: string): string | null {
  const all = ctx.query.getAll(name);
  if (all.length > 1) throw new MockProblem(400, 'bad_request', { detail: `${name} given twice.` });
  return all[0] ?? null;
}

/** An integer parameter in [min, max], or null when absent; 400 otherwise. */
export function queryInt(ctx: MockContext, name: string, min: number, max: number): number | null {
  const raw = queryOne(ctx, name);
  if (raw === null) return null;
  const n = /^-?[0-9]{1,9}$/.test(raw) ? Number(raw) : NaN;
  if (!(n >= min && n <= max)) {
    throw new MockProblem(400, 'bad_request', {
      detail: `${name} must be an integer ${min}–${max}.`,
    });
  }
  return n;
}

const DISTRICT_ID = /^[0-9]{2}$/;

/** A path or query district id: 400 when malformed, 404 when no such district. */
export function districtParam(id: string | null | undefined, what = 'district_id'): string {
  if (!id || !DISTRICT_ID.test(id)) {
    throw new MockProblem(400, 'bad_request', { detail: `${what} must be a 2-digit BBS code.` });
  }
  if (!db.isDistrict(id)) throw new MockProblem(404, 'not_found', { detail: `No district ${id}.` });
  return id;
}

// ---- Pagination ----------------------------------------------------------------------------

/**
 * One page of `all` from `?limit=&cursor=` (API-CONTRACT §7). `picked` lists the index in
 * `all` of each item on the page (for pagePending). 400 on a bad limit or cursor.
 */
export function paginateQuery<T>(
  ctx: MockContext,
  all: readonly T[],
  keyOf: (item: T) => string,
): { page: Page<T>; picked: number[] } {
  const limit = parseLimit(queryOne(ctx, 'limit'));
  if (Number.isNaN(limit)) {
    throw new MockProblem(400, 'bad_request', { detail: 'limit must be an integer 1–50.' });
  }
  const cursor = queryOne(ctx, 'cursor');
  if (cursor !== null && (cursor === '' || cursor.length > 512 || decodeCursor(cursor) === null)) {
    throw new MockProblem(400, 'bad_request', { detail: 'Unknown cursor.' });
  }
  const r = paginate(all, { limit: limit ?? DEFAULT_LIMIT, cursor }, keyOf);
  if (!r) throw new MockProblem(400, 'bad_request', { detail: 'Unknown cursor.' });
  return { page: r.page, picked: r.page.items.map((_, i) => r.start + i) };
}

// ---- X-Demo-Pending ------------------------------------------------------------------------

const ITEM_POINTER = /^([a-z-]+):\/items\/([0-9]+)(\/.*)?$/;

/**
 * X-Demo-Pending for a list page built from a fixture page (`file`'s `items`): keeps the
 * `/items/<i>/…` entries of the items on the page, renumbered to their place on the page
 * (`picked[k]` = the index in the fixture of page item k). Null when nothing is pending.
 */
export function pagePending(file: string, picked: readonly number[]): string | null {
  return pickedPending(picked.map((index) => ({ file, index })));
}

/** Like pagePending, for a page whose items come from several fixture files. */
export function pickedPending(
  picks: ReadonlyArray<{ file: string; index: number }>,
): string | null {
  const out: string[] = [];
  picks.forEach(({ file, index }, at) => {
    for (const raw of (demoPendingValue(file) ?? '').split(',')) {
      const m = ITEM_POINTER.exec(raw.trim());
      if (m && Number(m[2]) === index) out.push(`${m[1]}:/items/${at}${m[3] ?? ''}`);
    }
  });
  return out.length ? out.join(', ') : null;
}

// ---- Responses -----------------------------------------------------------------------------

/** FNV-1a (32-bit) as 8 hex digits: a cheap, stable validator for ETag. */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function etagMatches(header: string | null, etag: string): boolean {
  if (!header) return false;
  const bare = (t: string) => t.trim().replace(/^W\//, '');
  return header.split(',').some((t) => t.trim() === '*' || bare(t) === bare(etag));
}

export interface JsonOptions {
  /** The fixture file this body came from: adds its X-Demo-Pending (demoPendingHeaders). */
  file?: string;
  /** An explicit X-Demo-Pending value (list pages: pagePending); wins over `file`. */
  pending?: string | null;
  status?: number;
  headers?: Record<string, string>;
  /** false: no ETag / 304 (short-lived bodies such as signed download URLs). */
  etag?: boolean;
}

/**
 * A JSON response. GETs get an ETag and `Cache-Control: private, no-cache`, and a matching
 * If-None-Match answers 304 (API-CONTRACT §4).
 */
export function json(ctx: MockContext, body: unknown, opts: JsonOptions = {}): Response {
  const text = JSON.stringify(body);
  const pendingHeaders =
    opts.pending !== undefined
      ? opts.pending
        ? { [DEMO_PENDING_HEADER]: opts.pending }
        : {}
      : opts.file !== undefined
        ? demoPendingHeaders(opts.file)
        : {};
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'private, no-cache',
    'X-Request-Id': ctx.requestId,
    ...pendingHeaders,
    ...opts.headers,
  };
  if (opts.etag !== false && ctx.method === 'GET' && (opts.status ?? 200) === 200) {
    const etag = `W/"${fnv1a(text + (pendingHeaders[DEMO_PENDING_HEADER] ?? ''))}"`;
    headers.ETag = etag;
    if (etagMatches(ctx.request.headers.get('If-None-Match'), etag)) {
      delete headers['Content-Type'];
      return new Response(null, { status: 304, headers });
    }
  }
  return new Response(text, { status: opts.status ?? 200, headers });
}

/** 204 No Content. */
export function noContent(ctx: MockContext): Response {
  return new Response(null, { status: 204, headers: { 'X-Request-Id': ctx.requestId } });
}

/** A fixture as it is now in the db, with its X-Demo-Pending; 404 when there is none. */
export async function fixture(ctx: MockContext, file: string): Promise<Response> {
  const body = await db.doc(file);
  if (body === null) throw new MockProblem(404, 'not_found');
  return json(ctx, body, { file });
}

/**
 * The JSON request body: 415 unsupported_media_type unless Content-Type is JSON, 400
 * bad_request when it doesn't parse.
 */
export async function readJson(ctx: MockContext): Promise<unknown> {
  const type = ctx.request.headers.get('Content-Type') ?? '';
  if (!/^application\/([a-z0-9.+-]+\+)?json\s*(;|$)/i.test(type)) {
    throw new MockProblem(415, 'unsupported_media_type', { detail: 'Send application/json.' });
  }
  const text = await ctx.request.clone().text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new MockProblem(400, 'bad_request', { detail: 'The body is not valid JSON.' });
  }
}

// ---- Injection -----------------------------------------------------------------------------

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The per-request override (query wins over header), parsed; 400 on bad syntax. */
function requestInjection(request: Request, url: URL): { delay?: string; fail?: string } {
  const delay = url.searchParams.get('__delay') ?? request.headers.get('X-Mock-Delay');
  const fail = url.searchParams.get('__fail') ?? request.headers.get('X-Mock-Fail');
  return {
    ...(delay !== null ? { delay } : {}),
    ...(fail !== null ? { fail } : {}),
  };
}

function failureResponse(requestId: string, f: FailWith): Response {
  if (f.kind === 'network') return HttpResponse.error();
  return problem(requestId, f.status, f.code, { detail: 'Injected by the mock server.' });
}

// ---- Idempotency ---------------------------------------------------------------------------

interface StoredResponse {
  bodyHash: string;
  status: number;
  headers: [string, string][];
  body: ArrayBuffer | null;
}

const headerList = (h: Headers) => {
  const out: [string, string][] = [];
  h.forEach((value, name) => out.push([name, value]));
  return out;
};

const IDEMPOTENCY_KEY = /^[A-Za-z0-9-]{8,64}$/;

const idempotencyStore = () =>
  db.collection('idempotency', () => new Map<string, StoredResponse>());

function replay(stored: StoredResponse, requestId: string): Response {
  const headers = new Headers(stored.headers);
  headers.set('X-Request-Id', requestId);
  headers.set('Idempotent-Replayed', 'true');
  return new Response(stored.body, { status: stored.status, headers });
}

// ---- route() -----------------------------------------------------------------------------

const REQUEST_ID = /^[A-Za-z0-9._:-]{1,64}$/;

function paramsOf(params: Record<string, string | readonly string[] | undefined>) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === 'string') out[k] = v;
    else if (v && v.length > 0) out[k] = v.join('/');
  }
  return out;
}

/** Makes sure a response carries the request id (resolvers may build their own). */
function withRequestId(res: Response, requestId: string): Response {
  if (res.type === 'error' || res.headers.get('X-Request-Id') === requestId) return res;
  const headers = new Headers(res.headers);
  headers.set('X-Request-Id', requestId);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/**
 * An MSW handler for `METHOD /api/v1<path>` on any origin, wrapped in the kit's pipeline (see
 * the top of this file). `path` uses MSW syntax: `/districts/:district_id/offices`.
 */
export function route(
  method: Method,
  path: string,
  options: RouteOptions,
  resolver: Resolver,
): HttpHandler {
  const auth = options.auth ?? 'content.read';
  const allowed = options.query ?? [];
  return http[method](`${API_PATTERN}${path}`, async ({ request, params }) => {
    const url = new URL(request.url);
    const sent = request.headers.get('X-Request-Id');
    const requestId = sent && REQUEST_ID.test(sent) ? sent : uuidv4();
    const upper = request.method.toUpperCase();
    const apiPath = url.pathname.slice(url.pathname.indexOf(API_PREFIX) + API_PREFIX.length) || '/';

    try {
      // 2. Injection: delay, then a forced failure.
      const own = requestInjection(request, url);
      let failure: FailWith | null;
      try {
        const range = own.delay !== undefined ? parseDelay(own.delay) : configuredDelay();
        const ms = pickDelay(range);
        if (ms > 0) await sleep(ms);
        failure =
          own.fail !== undefined && own.fail.trim() !== ''
            ? parseFailWith(own.fail)
            : takeConfiguredFailure(upper, apiPath);
      } catch (e) {
        if (e instanceof InjectSyntaxError)
          throw new MockProblem(400, 'bad_request', { detail: e.message });
        throw e;
      }
      if (failure) return failureResponse(requestId, failure);

      // 3. Auth.
      const personaId = personaFromAuthorization(request.headers.get('Authorization'));
      const persona = personaId ? PERSONAS[personaId] : null;
      checkAuth(auth, persona);

      // 4. Query parameters.
      checkQuery(url.searchParams, allowed);

      const ctx: MockContext = {
        request,
        url,
        method: upper,
        path: apiPath,
        params: paramsOf(params),
        query: url.searchParams,
        persona,
        requestId,
      };

      // 5. Idempotency-Key (POST only, API-CONTRACT §4).
      const key = upper === 'POST' ? request.headers.get('Idempotency-Key') : null;
      if (key !== null) {
        if (!IDEMPOTENCY_KEY.test(key)) {
          throw new MockProblem(400, 'bad_request', {
            detail: 'Idempotency-Key must be 8–64 of A-Z a-z 0-9 -.',
          });
        }
        const storeKey = `${personaId ?? '-'} ${apiPath} ${key}`;
        const bodyHash = fnv1a(await request.clone().text());
        const stored = idempotencyStore().get(storeKey);
        if (stored) {
          if (stored.bodyHash !== bodyHash) {
            throw new MockProblem(422, 'idempotency_key_reused', {
              detail: 'This Idempotency-Key was used with a different body.',
            });
          }
          return replay(stored, requestId);
        }
        const res = withRequestId(await resolver(ctx), requestId);
        if (res.status < 500 && res.type !== 'error') {
          idempotencyStore().set(storeKey, {
            bodyHash,
            status: res.status,
            headers: headerList(res.headers),
            body: res.body ? await res.clone().arrayBuffer() : null,
          });
        }
        return res;
      }

      // 6. The resolver.
      return withRequestId(await resolver(ctx), requestId);
    } catch (e) {
      if (e instanceof MockProblem) return problemFrom(requestId, e);
      console.error(`[mock api] ${upper} ${apiPath} failed:`, e);
      return problem(requestId, 500, 'internal_error', { detail: 'The mock handler threw.' });
    }
  });
}
