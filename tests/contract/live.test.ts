// @vitest-environment node
// Live contract run against a real backend (ARCHITECTURE §10, definition of done #1):
//
//   CONTRACT_BASE_URL=https://staging.example.org/api/v1 CONTRACT_TOKEN=<persona token> \
//     pnpm test:contract
//
// Optional: CONTRACT_DISTRICT (default 82, Rajbari, the fixture district). Read-only: it only
// sends GETs. Skipped when CONTRACT_BASE_URL is not set.
import { describe, expect, it } from 'vitest';
import { bundleSpec, makeValidator, obj } from './spec.ts';

const BASE = process.env.CONTRACT_BASE_URL?.replace(/\/$/, '');
const TOKEN = process.env.CONTRACT_TOKEN;
const D = process.env.CONTRACT_DISTRICT ?? '82';

describe.skipIf(!BASE)('live backend', () => {
  const spec = BASE ? bundleSpec() : {};
  const validate = BASE ? makeValidator(spec) : () => null;
  const headers = (): Record<string, string> => ({
    Accept: 'application/json',
    'Accept-Language': 'bn',
    'X-Request-Id': crypto.randomUUID(),
    ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
  });
  const okSchema = (template: string) =>
    obj(
      obj(obj(obj(obj(obj(obj(spec.paths)[template]).get).responses)['200']).content)[
        'application/json'
      ],
    ).schema;

  const reads: [template: string, url: string][] = [
    ['/me', '/me'],
    ['/me/footprint', '/me/footprint'],
    ['/admin-areas', '/admin-areas'],
    ['/home', '/home'],
    ['/districts/{district_id}', `/districts/${D}`],
    ['/districts/{district_id}/chapters/district', `/districts/${D}/chapters/district`],
    ['/districts/{district_id}/chapters/brac', `/districts/${D}/chapters/brac`],
    ['/districts/{district_id}/chapters/context', `/districts/${D}/chapters/context`],
    ['/districts/{district_id}/chapters/visit', `/districts/${D}/chapters/visit`],
    ['/districts/{district_id}/offices', `/districts/${D}/offices`],
    ['/stories', `/stories?district_id=${D}`],
    ['/awards', `/awards?district_id=${D}`],
    ['/documents', `/documents?district_id=${D}`],
    ['/me/submissions', '/me/submissions'],
  ];

  it.each(reads)('GET %s matches the contract', async (template, url) => {
    const res = await fetch(`${BASE}${url}`, { headers: headers() });
    expect(res.status, url).toBe(200);
    expect(validate(okSchema(template), await res.json())).toBeNull();
  });

  it('a missing district is a problem+json 404 that echoes X-Request-Id', async () => {
    const h = headers();
    const res = await fetch(`${BASE}/districts/00`, { headers: h });
    expect(res.status).toBe(404);
    expect(res.headers.get('Content-Type')).toMatch(/^application\/problem\+json/);
    expect(res.headers.get('X-Request-Id')).toBe(h['X-Request-Id']);
    const body: unknown = await res.json();
    expect(validate({ $ref: '#/components/schemas/Problem' }, body)).toBeNull();
    expect(obj(body).code).toBe('not_found');
  });

  it('an unknown query parameter is 400 unknown_parameter', async () => {
    const res = await fetch(`${BASE}/stories?page=2`, { headers: headers() });
    expect(res.status).toBe(400);
    expect(obj(await res.json()).code).toBe('unknown_parameter');
  });
});
