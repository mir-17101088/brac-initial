# Feature mock handlers

One file per feature, owned by that feature's agent (ARCHITECTURE §11): `stories.ts` (B6),
`awards.ts` (B7), `contribute.ts` (B8), `review.ts` (B9), `footprint.ts` (B10), and so on.
`mocks/handlers.ts` picks up every `*.ts` here (not `*.test.ts`) and puts them after the
control endpoints and before the core handlers, so a feature may take over a core route.
Until a route has a handler, the `/api/v1` catch-all answers a Problem 404 "No mock handler
yet" and warns once in the console.

The contract for a file:

```ts
import { db, FILES } from '../db/index.ts';
import { json, pagePending, paginateQuery, route } from '../core/kit.ts';
import type { Schema } from '../../src/api/types.ts';

export const handlers = [
  route('get', '/stories', { query: ['district_id', 'type', 'limit', 'cursor'] }, async (ctx) => {
    const file = FILES.stories('82');
    const all = (await db.doc<Schema<'StoryPage'>>(file))?.items ?? [];
    const { page, picked } = paginateQuery(ctx, all, (s) => s.id);
    return json(ctx, page, { pending: pagePending(file, picked) });
  }),
];
```

- Build every handler with `route(method, path, { auth, query }, resolver)` from
  `../core/kit.ts`. `auth` defaults to `content.read`; use `'session'`, `'public'` or another
  capability, and `requireCan(ctx, 'review.decide', { districtId })` for a scoped check.
  `query` lists the allowed query parameters (anything else is 400 `unknown_parameter`).
- Answer with `json(ctx, body, { file })` for a fixture (adds its `X-Demo-Pending`), or
  `{ pending: pagePending(file, picked) }` for a page cut from a fixture list; `noContent(ctx)`
  for 204. Throw `new MockProblem(status, code, { detail, errors })` for errors (codes from
  `api/errors.yaml`; 422 `errors[]` with `{ field, code, message: { bn, en } }`).
- State lives in `db` (`mocks/db/index.ts`): `db.doc(file)` is the fixture as mutable state,
  `db.collection(name, seed)` holds anything else (submissions, the review queue). Both reset
  with `POST /__mock/reset` and between tests. Never invent content: if a fixture is missing,
  answer 404 and tell F3.
- POST routes get Idempotency-Key replay for free; latency and failure injection apply to
  every `route()`.
- Test the file in `tests/contract/mock-api.test.ts` style (`useMockApi()` from
  `mocks/node.ts`, responses validated against the spec). The fixture loop there already
  validates any manifest path your handler serves.
