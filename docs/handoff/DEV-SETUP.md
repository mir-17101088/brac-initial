# Developer setup

How to install, run and check the BRAC District Directory front end. Architecture:
`docs/architecture/ARCHITECTURE.md` (§1 stack, §2 layout, §6 budgets).

## Prerequisites

| Tool    | Version                                          | Notes                                                                                              |
| ------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Node.js | 24 LTS (`>=24 <25`, enforced by `engine-strict`) | jsdom 30+ needs 24.15+, so it is held at 29 while machines run older 24.x. Prefer the latest 24.x. |
| pnpm    | 10.34.6, pinned in `packageManager`              | Run it through Corepack (bundled with Node 24). No global install needed.                          |
| Git     | any recent                                       |                                                                                                    |
| Chrome  | optional                                         | Lets local e2e runs skip Playwright's browser download (`PW_CHANNEL=chrome`).                      |

Corepack: `corepack enable` puts a `pnpm` shim next to Node and needs admin rights on Windows
(Node lives in `C:\Program Files\nodejs`). Without admin, prefix every command with
`corepack`, for example `corepack pnpm install`. The commands below assume plain `pnpm`.

## Install

```sh
pnpm install          # exact versions from pnpm-lock.yaml
pnpm smoke87:install  # once: Chromium 87 for the smoke test (~161 MB Windows, ~136 MB Linux)
```

Dependency rules (`.npmrc`, `pnpm-workspace.yaml`):

- `save-exact=true`: every version is pinned exactly.
- `minimumReleaseAge: 20160`: pnpm never resolves a version published less than 14 days ago.
- Install scripts are blocked except `esbuild`. The skipped ones are listed, with reasons, in
  `pnpm-workspace.yaml`.
- No new dependency beyond ARCHITECTURE §1 without the orchestrator's OK (§11).

## Scripts

| Script                   | What it does                                                                                                                                                                                                                                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`               | Vite dev server.                                                                                                                                                                                                                                                             |
| `pnpm build`             | Production build to `dist/`, lowered to Chrome 84 (JS and CSS), with a usage-based polyfill chunk. Then fails if demo-only pending-marker code (`no-demo-markers.mjs`) or mock code (MSW, the mock auth adapter: `no-mock-code.mjs`) reached `dist/` (`tests/build-check/`). |
| `pnpm preview`           | Serves `dist/` on http://localhost:4173.                                                                                                                                                                                                                                     |
| `pnpm lint`              | ESLint (boundaries, compat, jsx-a11y, react-hooks, typescript-eslint), Stylelint, Prettier check.                                                                                                                                                                            |
| `pnpm format`            | Prettier write.                                                                                                                                                                                                                                                              |
| `pnpm typecheck`         | `tsc -b` over `tsconfig.app.json` (src, mocks) and `tsconfig.node.json` (configs, tests, pipeline).                                                                                                                                                                          |
| `pnpm test`              | Vitest (jsdom) unit and component tests: `src/**/*.test.tsx`, `mocks/**`, `tests/contract/**`, `tests/mock-api/**`.                                                                                                                                                          |
| `pnpm mock:serve`        | The mock API as an HTTP server on http://127.0.0.1:9090 (`--port`, `--host`, `--app dist` to serve the built app on the same origin, `--log`). See Mock API below.                                                                                                           |
| `pnpm test:mock-api`     | The mock API's own tests only (`mocks/`, `tests/mock-api/`).                                                                                                                                                                                                                 |
| `pnpm e2e`               | Playwright at 320, 390 and 1280 px against `vite preview`. Run `pnpm build` first.                                                                                                                                                                                           |
| `pnpm size`              | size-limit with the §6 budgets on `dist/`. Run `pnpm build` first.                                                                                                                                                                                                           |
| `pnpm api:lint`          | Redocly lint of `api/openapi.yaml` (config in `redocly.yaml`).                                                                                                                                                                                                               |
| `pnpm api:gen`           | Regenerates `src/api/generated/` (schema.d.ts, errors.ts, capabilities.ts) from `api/`. Alias: `api:types`.                                                                                                                                                                  |
| `pnpm api:check`         | Fails if `src/api/generated/` is stale. Run `pnpm api:gen` after any contract change.                                                                                                                                                                                        |
| `pnpm api:bundle`        | Bundles the split YAML into one spec file for the backend team.                                                                                                                                                                                                              |
| `pnpm data:build`        | Runs the data pipeline (`data-pipeline/run-all.ts`): admin master, KML import, geo, search index, name-fit, images, fixtures, placeholders, validate (~25 s). Needs the source files in `data-pipeline/sources/` (BRAC-INTAKE.md).                                           |
| `pnpm data:fixtures`     | Regenerates `mocks/fixtures/` from the CSV and pipeline outputs (also `data:admin`, `data:kml`, `data:geo`, `data:search`, `data:name-fit`).                                                                                                                                 |
| `pnpm data:images`       | Photos and report PDFs from `data-pipeline/sources/photos/` and `sources/reports/` into responsive WebP/AVIF/JPEG variants and `data-pipeline/out/media.json` (BRAC-INTAKE.md).                                                                                              |
| `pnpm data:placeholders` | Rebuilds the placeholder registry `data-pipeline/placeholders.json` and the mock server's `mocks/demo-pending.json` from the committed fixtures.                                                                                                                             |
| `pnpm data:validate`     | Checks every fixture, the geo files, the search index and the media against the contract, and that the registry is current.                                                                                                                                                  |
| `pnpm data:pending`      | Prints what BRAC still has to supply (`--kind photo` for one kind, `--json` for the raw entries).                                                                                                                                                                            |
| `pnpm data:test`         | The pipeline's tests only.                                                                                                                                                                                                                                                   |
| `pnpm test:contract`     | Ajv contract tests only (`tests/contract/`).                                                                                                                                                                                                                                 |
| `pnpm smoke87:install`   | Downloads Chromium r809590 (87.0.4272.0) to `.cache/smoke-chrome87/`.                                                                                                                                                                                                        |
| `pnpm smoke87`           | Loads every route in `tests/smoke-chrome87/routes.json` in Chromium 87; fails on any console error, uncaught exception, failed request or missing element. Run `pnpm build` first.                                                                                           |

Before every merge: `pnpm lint && pnpm typecheck && pnpm api:lint && pnpm api:check && pnpm test && pnpm build && pnpm size && pnpm smoke87`.
CI (`.github/workflows/ci.yml`) runs the same steps plus gitleaks. It stays inactive until a
GitHub repo exists.

Playwright browsers: CI or a machine without Chrome needs `pnpm exec playwright install chromium` once.
With Chrome installed, `PW_CHANNEL=chrome pnpm e2e` uses it instead.

## Mock API

Until BRAC's backend exists, `/api/v1` is answered by the mock API in `mocks/` (MSW 3,
ARCHITECTURE §1): the contract's endpoints with BRAC's fixtures, stateful until reset, behind
mock personas, with latency and failure injection. The same handlers run in three places:

| Mode                             | Command                                                                                                                                  | For                                                                                                |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| In the browser                   | `VITE_API_MODE=mock VITE_AUTH_ADAPTER=mock pnpm dev`                                                                                     | Day-to-day UI work. A service worker answers `/api/v1`; nothing else to run.                       |
| HTTP server + dev server         | `pnpm mock:serve`, then `API_PROXY=http://localhost:9090 VITE_AUTH_ADAPTER=mock pnpm dev`                                                | curl, e2e and offline tests, or the app's own service worker in dev.                               |
| Demo (app and API on one origin) | `VITE_AUTH_ADAPTER=mock VITE_SHOW_PENDING=1 pnpm build`, then `pnpm mock:serve --app dist` (add `--host 0.0.0.0` for a phone on the LAN) | The BRAC demo: the production bundle, the real service worker, every flow (ARCHITECTURE §12 Q3 b). |
| Tests                            | `useMockApi()` from `mocks/node.ts` in a `// @vitest-environment node` file                                                              | Vitest.                                                                                            |

`pnpm build` fails if MSW reaches `dist/` without `VITE_API_MODE=mock`, so a production build
can never carry it. `pnpm build:demo` (what `vercel.json` runs) makes a static demo in `dist/web`:
the mock API answers inside the page, without a service worker, and each visitor's visits and games
stay in their own browser. In dev the mock is a service worker. Service workers need a secure context: `localhost` works, a LAN IP over plain http does not
(use `mock:serve` there).

| Variable                                                              | Values                       | Read by                                 | Notes                                                                                                                      |
| --------------------------------------------------------------------- | ---------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_MODE`                                                       | `mock` or unset              | `src/app/mock-api.ts`, `vite.config.ts` | `mock` starts the in-browser mock API before the app renders. Dev and demo builds only.                                    |
| `VITE_API_BASE_URL`                                                   | URL, default `/api/v1`       | the app shell (`createApiClient`)       | The real backend (API-CONTRACT §14).                                                                                       |
| `VITE_MOCK_DELAY`, `VITE_MOCK_FAIL`, `VITE_MOCK_FAIL_RATE`            | injection syntax (below)     | `mocks/browser.ts`                      | Injection when the browser mock starts. The page URL wins: `?mock_delay=…&mock_fail=…&mock_fail_rate=…`.                   |
| `API_PROXY`                                                           | an origin                    | `vite.config.ts`                        | `pnpm dev` and `pnpm preview` forward `/api`, `/mock-media` and `/__mock` there. Not `VITE_`: it never reaches the bundle. |
| `MOCK_DELAY`, `MOCK_FAIL`, `MOCK_FAIL_RATE`, `MOCK_PORT`, `MOCK_HOST` | injection syntax; port; host | `pnpm mock:serve`                       | Injection at start; default port 9090, host 127.0.0.1.                                                                     |

**Personas.** The mock auth adapter's persona picker (`/signin`) signs in as one of five
fictional accounts (example.org); API requests then carry `Authorization: Bearer
mock.<persona>`, and curl can send the same header. `GET /__mock` lists them.

| Persona           | Token                         | Capabilities (`mocks/db/personas.ts`, from `api/examples/me.yaml` and `api/capabilities.yaml`)                           |
| ----------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `staff`           | `Bearer mock.staff`           | Read content, public and staff documents, own footprint, contribute, share learning, own submissions.                    |
| `district-editor` | `Bearer mock.district-editor` | Staff, plus review and edit for Rajbari (82).                                                                            |
| `moderator`       | `Bearer mock.moderator`       | Staff, plus review and edit everywhere, home curation, awards, audit log.                                                |
| `admin`           | `Bearer mock.admin`           | Everything, restricted documents and role management included.                                                           |
| `no-access`       | `Bearer mock.no-access`       | A valid SSO account without directory access: `GET /me` is 403 `account_not_permitted`, everything else 403 `forbidden`. |

No token (or any other token) is 401 `unauthenticated`. Preferences changed with
`PATCH /me/prefs` stick per persona until a reset.

**What the mock does.** Fixtures come from the data pipeline (`mocks/fixtures/`) and are never
invented: data that does not exist yet answers 404 `not_found` (the chapters of the 63
content-coming districts; offices and district maps except Rajbari 82 and Dhaka 26), which the
UI treats as an empty section. Every fixture response carries `X-Demo-Pending` (API-CONTRACT
§11). Like the real server it echoes `X-Request-Id`, sends `ETag` with
`Cache-Control: private, no-cache` (304 on `If-None-Match`) and problem+json errors, answers
400 `unknown_parameter` for unknown query parameters, and replays POSTs by `Idempotency-Key`.
Report links point at placeholder PDFs under `/mock-media/docs/`. A route no feature has
mocked yet answers 404 "No mock handler yet" and warns once in the console.

**Latency and failures.** One syntax everywhere (`mocks/core/inject.ts`):

- Delay: `800` (ms), `300-1500` (uniform), `real` (100–400 ms) or `0`.
- Failures: rules `[METHOD ]PATH=WITH[ xN]` separated by `;`. `PATH` is relative to `/api/v1`;
  `*` matches one segment and `**` the rest. `WITH` is a status (`503`), an error code from
  `api/errors.yaml` (`not_found`, `version_conflict`, `rate_limited`...) or `network` (no
  response at all). ` xN` fails only the next N matching requests. 429 and 503 carry
  `Retry-After: 1`.
- Fail rate: `0`–`1`, the share of API requests that fail with 503 at random.

```sh
# At start
MOCK_DELAY=real MOCK_FAIL="GET /districts/*/chapters/brac=503 x2; /me=network" pnpm mock:serve
#   browser mock: http://localhost:5173/?mock_delay=real&mock_fail=/home=503
# At run time (the HTTP server and the browser mock alike)
curl -X PUT localhost:9090/__mock/config -d '{"delay": "300-1500", "fail": "/home=rate_limited x1"}'
curl -X DELETE localhost:9090/__mock/config   # injection off
curl -X POST localhost:9090/__mock/reset      # data back to the fixtures, injection off
#   browser console: __bdMock.config({ fail: 'GET /home=503 x1' }); __bdMock.reset()
# Per request: query __delay / __fail, or headers X-Mock-Delay / X-Mock-Fail
curl -H "Authorization: Bearer mock.staff" "localhost:9090/api/v1/home?__fail=503"
```

| Control endpoint        | Does                                                                       |
| ----------------------- | -------------------------------------------------------------------------- |
| `GET /__mock`           | Personas with their `Authorization` values, and the injection config.      |
| `GET /__mock/config`    | The injection config, in the syntax `PUT` accepts.                         |
| `PUT /__mock/config`    | `{"delay", "fail", "fail_rate"}`, any subset; replaces only the keys sent. |
| `DELETE /__mock/config` | Injection off.                                                             |
| `POST /__mock/reset`    | Data back to the fixtures (preferences, feature state), injection off.     |

The control endpoints live outside `/api/v1`; a real backend has none of them.

**Feature handlers.** Each feature agent owns `mocks/handlers/<feature>.ts`; the contract is in
`mocks/handlers/README.md`.

## Demo builds: pending markers

`VITE_SHOW_PENDING=1` (dev and demo builds only, never production) outlines every value BRAC
has not supplied yet with a dashed magenta line. The mock server sends the list per response
in the `X-Demo-Pending` header (API-CONTRACT §11, CR-5; `mocks/demo-pending.ts` for the
handlers); `src/api/pending.ts` notes it against the response body, and components spread
`pendingProps(obj, key, className)` on the element that renders the value. In a production
build the code compiles out, and `pnpm build` fails if any of it reaches `dist/`.

```sh
VITE_SHOW_PENDING=1 pnpm dev      # or put it in .env.local
```

## Browser floor (one floor for JS, CSS and lint)

- `browserslist` in `package.json`: `chrome >= 84, and_chr >= 84`. ESLint compat, Stylelint and
  plugin-legacy's polyfill detection read it. `FLOOR` in `vite.config.ts` must match.
- JS: `@vitejs/plugin-legacy` (modern-only) sets `build.target` to `chrome84` and adds a
  usage-based core-js chunk. CSS: Lightning CSS lowers nesting, `inset`, media-range syntax
  and colour functions.
- TypeScript `lib` is ES2020, so `Array#at`, `Object.hasOwn`, `findLast`, `toSorted`,
  `Object.groupBy` and `String#replaceAll` fail the type-check. ESLint compat catches
  `structuredClone` and `crypto.randomUUID`, and a restricted-property rule catches
  `AbortSignal.timeout`/`any`.
- Stylelint rejects `aspect-ratio`, `dvh`/`svh`/container units, `:has()`, `:is()`, `:where()`,
  `@container` and `@layer`.

## Auth (ARCHITECTURE §4)

`src/auth` reads four public build variables. Put local values in `.env.local` (git-ignored by
`.env.*`). None of them is a secret, and none may ever hold one: everything `VITE_*` ends up in
the bundle.

| Variable                | Values                                     | Default      | Needed for                                                                                                             |
| ----------------------- | ------------------------------------------ | ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `VITE_AUTH_ADAPTER`     | `oidc`, `cookie` or `mock`                 | `oidc`       | Always. Any other value counts as `oidc`.                                                                              |
| `VITE_OIDC_ISSUER`      | The IdP issuer URL (OIDC discovery)        | none         | `oidc`. Without it or the client id the adapter does not load and `/signin` shows "সাইন ইন সেবা এখন পাওয়া যাচ্ছে না". |
| `VITE_OIDC_CLIENT_ID`   | The public PKCE client id (no secret)      | none         | `oidc`.                                                                                                                |
| `VITE_AUTH_CSRF_COOKIE` | Name of the BFF's non-HttpOnly CSRF cookie | `XSRF-TOKEN` | `cookie`. An empty value counts as unset.                                                                              |

**`oidc` (default).** Authorisation code + PKCE S256 through `oidc-client-ts`, scopes
`openid profile email offline_access`. Register a public client with:

- redirect URI `<app origin>/auth/callback` and post-logout redirect URI `<app origin>/signin`;
- refresh-token rotation (`offline_access`). There is no silent-renew iframe URI: without a
  refresh token the session simply expires and the user signs in again through a redirect.

The user and the OIDC state live in `sessionStorage` (`oidc.*` keys), never `localStorage`.

**`cookie` (BFF).** The backend holds the tokens; the browser has an HttpOnly session cookie
and a readable CSRF cookie. The BFF serves these on the app's origin (they are page
navigations, not API calls, so they are not in `api/openapi.yaml`; details in API-CONTRACT §3):

| Endpoint                                   | Called by                       | Does                                                                                               |
| ------------------------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `GET /auth/login?return_to=/auth/callback` | Full-page navigation (sign-in)  | Starts the IdP sign-in; afterwards sets both cookies and redirects to `return_to`.                 |
| `POST /auth/logout`                        | A form POST, field `csrf_token` | Checks the token against the CSRF cookie, ends the session, clears both cookies, 303 to `/signin`. |

`/auth/callback` and `/signin` are app routes: the SPA fallback must serve `index.html` for them.
Every non-GET API request carries `X-CSRF-Token` with the CSRF cookie's value.

**`mock`.** For dev, e2e and the BRAC demo: `VITE_AUTH_ADAPTER=mock pnpm dev`. `/signin` shows
a persona picker (staff, district editor (Rajbari), moderator, admin, no access); sign-in walks
the same `/auth/callback` path as OIDC with `?persona=<id>`, and API requests carry
`Authorization: Bearer mock.<persona id>`, which the mock API's `/me` handler (F7) maps to that
persona (`no-access` gets 403 `account_not_permitted`). Tokens last an hour and renew on their
own. For testing expiry, `auth.provider()` resolves the mock adapter: `expireNow()` expires the
token (the next request gets a 401, renews and replays) and `expireNow({ renewable: false })`
runs the session-expired flow. The mock adapter is only bundled when `VITE_AUTH_ADAPTER=mock`
(§9: no mock code in production).

## Import rules (ESLint, ARCHITECTURE §2)

- `features/*` may import `ui`, `api`, `auth`, `permissions`, `i18n` and `lib`, never another
  feature. `src/app` reaches a feature only through its `routes.ts` or `index.ts`.
- `ui` imports only `lib`, `i18n` and `styles`.
- Only `src/permissions/` reads `.capabilities`. Only `src/api/client.ts` calls `fetch`
  (the service worker and mocks are exempt). Only `src/ui/RichText/` may use
  `dangerouslySetInnerHTML`.
- `eslint.config.js` lists the allowed edges for the other folders. Change them only with the
  orchestrator's OK.

## Chromium 87 smoke test: manual fallback

`pnpm smoke87:install` uses `@puppeteer/browsers` to fetch from Google's official Chromium
snapshot bucket:
`https://storage.googleapis.com/chromium-browser-snapshots/<Win_x64|Linux_x64|Mac>/809590/`.
If that is blocked (proxy, offline machine):

1. On a machine that can reach it, download `chrome-win.zip` (or `chrome-linux.zip`) from that
   folder. Use no other source.
2. Unzip it anywhere, then point the harness at the executable:
   `CHROME87_PATH=/path/to/chrome-win/chrome.exe pnpm smoke87`.

The harness checks that the browser reports major version 87 and refuses anything else.
