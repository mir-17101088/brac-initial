# API contract: notes for the backend team

The BRAC District Directory front end talks to its backend only through the contract in
`api/`. This file explains how to read it, what the client does with it, and the questions
that are still open. Architecture background: `docs/architecture/ARCHITECTURE.md` §3 (API
layer), §4 (auth and permissions), §10 (handoff).

Contract version: `info.version` 0.1.0 (draft, not yet agreed with the backend lead).

## 1. Reading the spec

| File                    | What it holds                                                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/openapi.yaml`      | Root (OpenAPI 3.1). Conventions in `info.description`, shared parameters, headers and error responses, and a `components.schemas` index of every schema.                                                                                                                                    |
| `api/paths/*.yaml`      | The 39 operations on 34 paths, by area: `me`, `areas`, `districts`, `geo`, `content`, `contribute`, `review`, `client-errors`.                                                                                                                                                              |
| `api/schemas/*.yaml`    | The schemas (JSON Schema 2020-12). Comments at the top of each file give the CSV row or design source.                                                                                                                                                                                      |
| `api/examples/*.yaml`   | Examples for every request and response. Rajbari (district 82) text is BRAC's demo CSV verbatim; counts, codes and coordinates come from upazila.json and the BRAC KML. People are fictional personas (example.org). Ids, timestamps, image URLs and English translations are illustrative. |
| `api/errors.yaml`       | Every error code: HTTP status, when it happens, what the UI does, whether the client retries, and the bn/en message.                                                                                                                                                                        |
| `api/capabilities.yaml` | Every capability string, its scope grammar, its meaning and the proposed default roles.                                                                                                                                                                                                     |
| `redocly.yaml`          | Lint rules (`recommended-strict` plus a few extras).                                                                                                                                                                                                                                        |

Commands (prefix with `corepack` if pnpm isn't on your PATH):

| Command              | Does                                                                                                                                                                                                                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm api:lint`      | Redocly lint. Must be clean.                                                                                                                                                                                                                                                        |
| `pnpm api:bundle`    | Writes `api/dist/openapi.json` (one file, for codegen or import into your tools) and `api/dist/index.html` (rendered docs). The HTML is prerendered, so it reads without scripts, but its interactive layer loads Redoc from Redocly's CDN when opened. `api/dist/` is git-ignored. |
| `pnpm api:gen`       | Regenerates `src/api/generated/` (TS types, error table, capability list). Also `pnpm api:types`.                                                                                                                                                                                   |
| `pnpm api:check`     | Fails when `src/api/generated/` is stale.                                                                                                                                                                                                                                           |
| `pnpm test:contract` | Validates every example against its schema and checks the error and capability tables (§12 for running it against your server).                                                                                                                                                     |

**Change workflow.** Edit the YAML, then `api:lint`, `api:gen`, `pnpm typecheck` (which flags
every client file a change breaks) and `test:contract`. Once the contract is handed over, a
breaking change needs the backend lead's agreement, an `info.version` bump and a CHANGELOG
line. `oasdiff` is the planned breaking-change check; it is a Go binary, not installed yet.

## 2. Conventions

- JSON, UTF-8, snake_case, base path `/api/v1`.
- **Every key in a response is always present.** `null` means "not supplied yet" (the UI then
  applies that section's empty rule); `[]` means "none". Don't omit keys.
- Lengths are **Unicode code points** (JSON Schema `maxLength` counts code points). Bangla
  vowel signs and the hasanta count, so a Bangla string has more code points than glyphs.
  The client's counters count the same way, so its limits match your 422s.
- Numbers are raw (Latin digits, no separators). The client formats them (Bangla digits,
  lakh grouping). A sourced figure is a `Metric` with `qualifier` exact, approx (shown as
  "প্রায়"/"~") or plus ("৫৫০+").
- Dates are ISO 8601. Date-times carry an offset (`2026-10-20T09:30:00+06:00`). Phones are
  E.164 (`+8802000000003`); the client builds both the `tel:` link and the display from it.
- Ids are opaque strings. Districts use the 2-digit BBS code (`82` = Rajbari), upazilas the
  8-digit upazila.json GeoCode. Slugs and old spellings (`aliases`) come from `/admin-areas`.
  Upazilas carry a `slug` too (CR-4), unique across the country (`rajbari-sadar`,
  `kaliganj-gazipur`), or `null` while the backend has none.
- Readers only ever receive published content. Pending media is visible only to the
  submitter and reviewers.

## 3. Auth

Everything sits behind BRAC SSO. The client supports two modes; pick one with Mir. The build
picks it with `VITE_AUTH_ADAPTER` (`oidc` or `cookie`); `docs/handoff/DEV-SETUP.md` (Auth)
lists every auth variable.

**OIDC (default)**

- Authorisation code + PKCE S256, public client (`VITE_OIDC_CLIENT_ID`, no secret) at the
  issuer `VITE_OIDC_ISSUER`, scopes `openid profile email offline_access`. The discovery
  document, token endpoint and end-session endpoint must allow the app origin (CORS): the
  code exchange and refreshes are browser requests.
- Register the redirect URI `<app origin>/auth/callback` and the post-logout redirect URI
  `<app origin>/signin`. Without an `end_session_endpoint` sign-out only drops the local session.
- Refresh-token rotation with an absolute lifetime. The client renews 60 s before expiry and
  after the first 401, with the refresh token only: no iframe, no `prompt=none`. With no refresh
  token the session expires and the user signs in again through a normal redirect.
- The client sends `Authorization: Bearer <access token>`. Tokens stay in the tab's
  `sessionStorage` (never `localStorage`) and die with the tab.
- When a different `sub` signs in on a device, the client wipes the previous user's local data.

**Cookie / BFF (recommended to you, since tokens never reach JS)**

- An HttpOnly, Secure, SameSite=Lax session cookie on the app's origin. The client sends
  `credentials: 'include'` and, on every non-GET request, `X-CSRF-Token` with the value of a
  non-HttpOnly CSRF cookie: `XSRF-TOKEN`, or the name set in `VITE_AUTH_CSRF_COOKIE`. Set and
  clear the two cookies together: the client reads the CSRF cookie as the sign that a session
  exists, and `GET /me` confirms it.
- Two endpoints on the app's origin. They are page navigations, not API calls, so they are
  not in `api/openapi.yaml`:

| Endpoint                                   | Request                                                                     | Response                                                                                                                                                                                                               |
| ------------------------------------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /auth/login?return_to=/auth/callback` | Full-page navigation                                                        | Redirects to the IdP. After the IdP comes back (to the BFF's own callback), sets both cookies and redirects to `return_to`. Accept only a path starting with a single `/`; anything else means `/` (no open redirect). |
| `POST /auth/logout`                        | Form POST (`application/x-www-form-urlencoded`) with the field `csrf_token` | 403 when `csrf_token` does not match the CSRF cookie. Otherwise ends the session (and the IdP session), clears both cookies and answers 303 to `/signin`.                                                              |

- `return_to` is always `/auth/callback`: the client keeps the user's place (path, scroll,
  open sheet, draft) itself. A failed sign-in redirects to `/auth/callback` without setting the
  cookies; the client then shows "সাইন ইন সেবা এখন পাওয়া যাচ্ছে না" with a retry.
- `/auth/callback` and `/signin` are app routes: the SPA fallback serves `index.html` for them.
- There is no refresh endpoint: the BFF refreshes its own tokens. A 401 from the API means the
  BFF session is gone, and the client runs the session-expired flow below.

The mock adapter's `Authorization: Bearer mock.<persona>` tokens are for the mock server only.
A real server must reject them.

What the client does with auth errors:

- **401** (`unauthenticated`): one silent renew, then it replays the request once. If that is
  still 401, the user sees "আপনার সেশন শেষ হয়েছে" and signs in again; drafts are kept and
  queued writes replay afterwards with their original `Idempotency-Key`.
- **403 `forbidden`**: the capability is missing for this resource or action. The client
  refetches `/me`, since capabilities may have changed.
- **403 `account_not_permitted`** (from `GET /me` only): a valid SSO account with no access
  to the directory at all. The client shows a sign-in error with a contact line.

The UI hides what a user can't use, but **the server enforces every rule**.

## 4. Headers

The client sends on every request:

| Header            | Value                                                             | Server                                                                                                                                                |
| ----------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `X-Request-Id`    | UUID v4, new for each attempt                                     | Echo it in the response header and in `Problem.request_id`; log it.                                                                                   |
| `Accept-Language` | `bn` or `en`, the UI language                                     | Payloads carry both languages, so content must **not** vary by it. Use it only for text you generate outside LText (`Problem.title`) and for logs.    |
| `Idempotency-Key` | UUID v4 on every POST, reused on every retry and after re-sign-in | Store the first response per key for 24 h. Same key + same body: return the stored response. Same key + different body: 422 `idempotency_key_reused`. |
| `If-None-Match`   | Sent by the browser cache                                         | Answer 304 when unchanged.                                                                                                                            |

You send on every GET: `ETag` and `Cache-Control: private, no-cache`. Send `Retry-After`
with 429 and, when known, 503.

## 5. Errors

Every 4xx and 5xx body is `application/problem+json` (RFC 9457) with `code` and
`request_id`, and `errors[]` on 422:

```json
{
  "type": "about:blank",
  "title": "Unprocessable Content",
  "status": 422,
  "code": "validation_failed",
  "errors": [
    {
      "field": "details",
      "code": "too_short",
      "message": { "bn": "অন্তত ২০ অক্ষর লিখুন", "en": "Write at least 20 characters" }
    }
  ],
  "request_id": "c4d5e6f7-0819-4a2b-b3c4-d5e6f708192a"
}
```

- `code` comes from `api/errors.yaml` (20 server codes). The client maps it to a UI behaviour
  through that table. `message` (LText) is optional and overrides the table's default.
  `detail` is for developers: never PII, and the client never shows it.
- `errors[].field` is the request field path in dotted form with indexes (`details`,
  `attachments.0`), matching the form field names. `errors[].code` is one of `required`,
  `too_short`, `too_long`, `too_many`, `invalid_format`, `invalid_url`, `invalid_value`,
  `not_found`, `upload_not_ready`, `consent_required`.
- **Unknown code or no problem body** (a proxy's HTML 502): the client maps the HTTP status
  (the table is in `ErrorCode.description`). Please still send problem bodies from your own
  code.
- **Retries.** The client retries only network failures, timeouts, 429, 502, 503 and 504,
  only on GET, PUT and DELETE and on POSTs (which always carry an `Idempotency-Key`), twice,
  at about 1 s and 3 s, honouring `Retry-After` up to 30 s. It never retries PATCH, 500 or
  other 4xx, and it spends no retries while the phone is offline.
- **Timeouts.** 15 s for reads and 60 s for writes, response body included. Phones on slow
  networks need the whole body inside that window, so keep responses small and gzip them.

## 6. Capabilities

`GET /me` returns `capabilities: string[]` with the grammar `action[:qualifier]`:

- no scope: `content.read`
- district scope: `review.decide:82` for one district, `review.decide:*` for all. A
  district-scoped action without a qualifier grants nothing.
- tier scope: `doc.download:public`, `doc.download:staff`, `doc.download:restricted`

The 13 actions, their meanings and the proposed role mapping (staff, district editor,
moderator, admin) are in `api/capabilities.yaml`; BRAC and you confirm the mapping. The
client ignores strings it doesn't know, so you can ship a new capability before the client
uses it. The UI never mentions role names, only capabilities.

| Operation                                                                                                                         | Needs                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Reads of published content (home, admin areas, districts, chapters, offices, maps, search index, stories, awards, documents list) | `content.read`                                                                                        |
| `GET /documents/{id}/download`                                                                                                    | `doc.download:{tier}` of that document; restricted rows the user can't download are left out of lists |
| `/me/footprint*`                                                                                                                  | `footprint.manage_own`                                                                                |
| `POST /uploads`                                                                                                                   | `submission.create` or `learning.create`, by `purpose`                                                |
| `POST /submissions`                                                                                                               | `submission.create`                                                                                   |
| `POST /learning-posts`                                                                                                            | `learning.create`                                                                                     |
| `/me/submissions*`, `/me/learning-posts/*`                                                                                        | `submission.read_own`                                                                                 |
| `GET /review/items*`                                                                                                              | `review.read` for the item's district                                                                 |
| `POST /review/items/{id}/decision`, `/claim`                                                                                      | `review.decide` for the item's district                                                               |
| `GET /me`, `PATCH /me/prefs`                                                                                                      | a signed-in account                                                                                   |
| `POST /client-errors`                                                                                                             | nothing (accepted without a session, rate-limited per IP)                                             |

## 7. Lists, filters and caching

- **Long lists** (stories, awards, documents, my submissions, the review queue) use cursor
  pagination: `?limit=12&cursor=…` (limit at most 50, default 12) returns
  `{items, next_cursor, total}`, with `next_cursor: null` on the last page. Cursors are opaque
  and must stay stable while new items arrive (the review queue depends on it).
- **Bounded lists** come back whole: admin areas, a district's offices (up to ~200), a
  district's programmes.
- **Filters** are snake_case query parameters. Multi-select repeats the key
  (`status=submitted&status=in_review`, OpenAPI `style: form, explode: true`). Sorting is
  `sort=created_at` or `sort=-created_at`. **Unknown parameters return 400
  `unknown_parameter`.**
- **The content manifest.** `GET /admin-areas` carries every district's `updated_at` (the
  latest change to its core, chapters or offices). The phone keeps the last 5 districts for
  offline use and refreshes a district only when its `updated_at` changes, so bump it on
  every content change.
- **Footprint** writes are idempotent and carry the client's `marked_at` (the tap time,
  possibly replayed from an offline outbox). Last write wins by `marked_at`, so an old replay
  never overrides a newer undo.

## 8. Languages

- `LText = {bn: string, en: string | null}`. Bangla is required for published content;
  `en: null` until translated, and the client then shows the Bangla marked `lang="bn"`. Each
  field has a capped variant (`LText40` = at most 40 code points in each language).
- **`LTextPending40` (CR-1)** is the one exception: `bn` may be null on names that come from
  English-only sources, until BRAC supplies the Bangla. It is used for office names and union
  names (the KML has English only) and for upazila names the pipeline could not mine from
  the KML addresses (~70 of 595). Send at least one language. The client shows the English,
  marked `lang="en"`, in the Bangla UI.
- `LRich` is HTML in a small allowed subset (`p h3 h4 ul ol li strong em blockquote figure
figcaption img a`). Sanitise on save; the client sanitises again. `img src` only from the
  media origin; `a href` only `https:`, `mailto:` or `tel:`.
- Learning posts are written by one person in one language, so `title` and `body` are plain
  strings with a `lang`, not LText.
- UI strings live in the client. Server-made text that reaches the user is only
  `Problem.message` and `errors[].message`, both LText.

## 9. Images, media and uploads

- **`Image`**: `variants[{w, format, url}]` at widths 360, 480, 800, 1200 and 1680 (skip widths
  above the source) in AVIF, WebP and JPEG; `width`/`height` of the source (for the aspect
  ratio); `focal {x, y}` in 0–1 (the client uses it for every crop); `dominant_color` (a
  `#RRGGBB` fill before the photo loads); `alt` (LText200); `credit`; `consent_on_file`. Never
  publish an image of people without recorded consent. Source photos are at least 4000×3000.
- **Media URLs** must load in a plain `<img>` or `<a download>` without an Authorization
  header: either signed and stable per variant (so caches work) or cookie-authenticated on
  the media origin. Documents are served with `Content-Disposition: attachment`; restricted
  documents have `file.url: null` and a short-lived URL from `GET /documents/{id}/download`.
- **Uploads**:
  1. `POST /uploads {name, mime, bytes, purpose}` returns `{file_id, upload: {method, url,
headers, fields}, expires_at}`. Presigned PUT straight to storage is preferred; a POST
     multipart to your own API also works (`fields` plus a `file` part).
  2. The client sends the bytes with XHR (for progress), with no Authorization header.
  3. `POST /uploads/{file_id}/complete`: check the type by magic bytes and the size, scan,
     strip metadata, store on the media origin. Answer 410 `upload_expired` after
     `expires_at` (the client asks for a new slot once), 413, 415, or 422 `upload_rejected`.
  4. Submissions and learning posts reference `file_id`s. Accepted types: JPEG, PNG, WebP,
     PDF; at most 5 files of 10 MB each. Photos are resized on the phone (2048 px long edge,
     JPEG 0.8, which also strips EXIF), but the server must enforce every limit itself.

## 10. Preferences

`GET /me` returns `prefs`, and `PATCH /me/prefs` takes only the keys that changed and returns
the full set:

| Key                    | Values                                 | Notes                                                                                                                                                                                     |
| ---------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lang`                 | `bn`, `en`                             | The UI language.                                                                                                                                                                          |
| `theme`                | `system`, `light`, `dark`              | **New (21 Oct).** Default `system` for a new account, which follows the phone's light/dark setting. The client mirrors it to localStorage so the right theme paints before `/me` arrives. |
| `data_saver`           | boolean                                | 1x images, photos below the hero on tap, no motion.                                                                                                                                       |
| `footprint_visibility` | `private`, `supervisor`, `leaderboard` | Proposed values (open, D7).                                                                                                                                                               |
| `email_notifications`  | boolean                                | Email when a submission's status changes.                                                                                                                                                 |

## 11. Endpoints

| Method           | Path                                              | Summary                                                                              |
| ---------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| GET              | `/me`                                             | The signed-in user, capabilities and preferences                                     |
| PATCH            | `/me/prefs`                                       | Change preferences                                                                   |
| GET              | `/me/footprint`                                   | My footprint (districts I have marked visited)                                       |
| GET, PUT, DELETE | `/me/footprint/{district_id}`                     | Visited or not / mark visited / undo                                                 |
| GET              | `/admin-areas`                                    | Divisions, districts and upazilas (the content manifest)                             |
| GET              | `/home`                                           | Home page payload                                                                    |
| GET              | `/districts/{district_id}`                        | District core (header, hero, chapter manifest)                                       |
| GET              | `/districts/{district_id}/chapters/district`      | Chapter 1, জেলা পরিচিতি                                                              |
| GET              | `/districts/{district_id}/chapters/brac`          | Chapter 2, ব্র্যাক এই জেলায়                                                         |
| GET              | `/districts/{district_id}/chapters/context`       | Chapter 3, প্রেক্ষাপট                                                                |
| GET              | `/districts/{district_id}/chapters/visit`         | Chapter 4, যাওয়ার আগে                                                               |
| GET              | `/districts/{district_id}/offices`                | All offices in a district (returned whole)                                           |
| GET              | `/geo/national`                                   | National map: 64 district outlines, label points, branch counts                      |
| GET              | `/geo/districts/{district_id}`                    | District map: outline, upazilas, neighbouring context, office points                 |
| GET              | `/geo/districts/{district_id}/upazilas`           | Finer upazila polygons (the upazila zoom level)                                      |
| GET              | `/search-index`                                   | Every district, upazila and office for offline search                                |
| GET              | `/stories`, `/stories/{story_id}`                 | Published stories; story detail (photo, video, social post, blog, staff perspective) |
| GET              | `/awards`, `/awards/{award_id}`                   | Award winners; biography                                                             |
| GET              | `/documents`, `/documents/{document_id}/download` | Reports; a short-lived download URL                                                  |
| POST             | `/uploads`, `/uploads/{file_id}/complete`         | Request an upload slot; confirm it                                                   |
| POST             | `/submissions`                                    | Send a correction or update (contribute)                                             |
| GET              | `/me/submissions`                                 | My submissions and learning posts, newest first                                      |
| GET, PATCH       | `/me/submissions/{submission_id}`                 | One of mine; resubmit or withdraw                                                    |
| POST             | `/learning-posts`                                 | Share learning                                                                       |
| GET, PATCH       | `/me/learning-posts/{post_id}`                    | One of mine; withdraw, resubmit or change visibility                                 |
| GET              | `/review/items`, `/review/items/{item_id}`        | The review queue; item detail with history                                           |
| POST             | `/review/items/{item_id}/decision`                | Approve, return (note required) or reject (reason required)                          |
| POST, DELETE     | `/review/items/{item_id}/claim`                   | Assign to me ("আমাকে দিন"); give it back                                             |
| POST             | `/client-errors`                                  | Client error reports (PII-scrubbed, route templates only)                            |

Writes that change a reviewed item send its `version`. A stale version is 409
`version_conflict`; a decision on an item someone else decided is 409 `already_decided`;
claiming an item another reviewer holds is 409 `claimed_by_other`.

**Changes from the 04 §2D draft:** chapter 1 has its own payload; the home `featured_award`
is the full award object (one request for home); the hazard name is capped at 24; several
fields are `null` until BRAC supplies them; learning posts are plain text + `lang`; new
`PATCH /me/prefs` (now with `theme`) and review-item claiming; length caps raised to fit
BRAC's verbatim CSV text (institution name 50, institution type label 40, food name 30).

**Change requests from the data pipeline (F3, 21 Oct 2026).** Applied in contract 0.1.0
before handover, so none needs a version bump yet:

- **CR-1:** `bn` may be null on office names, union names and upazila names
  (`LTextPending40`, §8).
- **CR-2:** the map files and the search index are API endpoints (`/geo/*`, `/search-index`,
  schemas in `api/schemas/geo.yaml`). They hold office names and positions, so they sit behind
  SSO like the rest (ARCHITECTURE §12 Q2, option a). The pipeline builds them
  (`data-pipeline/out/geo/`, `out/search-index.json`); serve the files as they are, with an
  ETag, and replace them when BRAC sends new boundaries or offices. The district mark sprite
  (`marks.svg`) has no offices and ships with the app.
- **CR-3:** `DistrictCore.name_em` (one width in em per language) is replaced by
  `name_fit`: per language and breakpoint range, the `wdth` (75–100) that fits the hero
  name on one line and, only when wdth 75 still overflows, a px size. Your backend stores
  the pipeline's `data-pipeline/out/name-fit.json` as it is; it changes only when the font
  does.
- **CR-4:** `Upazila.slug`, unique across the country, or null.

**CR-5: districts whose content is coming (data pipeline, 22 Oct 2026).** Also applied in
contract 0.1.0:

- **All 64 district cores exist.** `GET /districts/{district_id}` answers for every district,
  not only the ones BRAC has sent content for. The name, `name_fit`, stats, `mark_path` and
  neighbours come from the KML and `upazila.json`, so every district has them.
- **`DistrictCore.tagline` is nullable.** Null means BRAC has not sent the district's content
  yet.
- **"Content coming"** means `tagline === null` and every chapter in `chapters` has
  `has_content: false`. `hero_image` is null too, unless BRAC sends the hero photo before
  the rest. The client (`isContentComing` in
  `src/api/adapters/district.ts`) renders the district template from the core alone: name,
  mark, stats, neighbours, the map and the office list, with a content-coming panel in place
  of the chapter bar. It never requests the chapters of such a district, so the backend
  needs no chapter rows for it (a request for one may be 404). The mocks have no chapter
  files for those districts. The example `district-content-coming` in
  `api/examples/district.yaml`, abridged (aliases, `name_fit`, `division_id`, `mark_path`,
  neighbours and `updated_at` are present as for any district):

  ```json
  {
    "id": "01",
    "slug": "bagerhat",
    "name": { "bn": "বাগেরহাট", "en": "Bagerhat" },
    "tagline": null,
    "hero_image": null,
    "stats": { "upazila_count": 9, "branch_count": 30, "area_km2": 3663 },
    "chapters": [
      { "id": "district", "has_content": false, "updated_at": "2026-09-23T19:38:00+06:00" },
      { "id": "brac", "has_content": false, "updated_at": "2026-09-23T19:38:00+06:00" },
      { "id": "context", "has_content": false, "updated_at": "2026-09-23T19:38:00+06:00" },
      { "id": "visit", "has_content": false, "updated_at": "2026-09-23T19:38:00+06:00" }
    ]
  }
  ```

  When BRAC sends the content, the district fills in like Rajbari: a tagline, a hero photo
  and chapters with `has_content: true`. Nothing in the client changes.

- **`X-Demo-Pending` (mock server only; your backend never sends it).** In dev and demo
  builds the mock server marks the values BRAC still has to supply, so reviewers can see
  them. The value is a comma-separated list of `kind:pointer` items, where the pointer is an
  RFC 6901 JSON pointer into that response's body, for example
  `X-Demo-Pending: district-content:/tagline, photo:/hero_image`. Kinds:
  `district-content` (content coming), `photo` (an image slot with no photo, or one still
  missing alt text, credit or consent), `pdf` (a report not sent yet), `url` (a link not
  given yet) and `derived` (a value read from CSV prose that BRAC confirms). The header is
  ASCII and under 4 KB. Missing English is not listed: the client sees `en: null` itself.
  The client reads the header only when built with `VITE_SHOW_PENDING=1` and outlines the
  values with a dashed magenta line; production builds compile that code out (`pnpm build`
  checks). The values per response come from the data pipeline
  (`mocks/demo-pending.json`, `corepack pnpm data:pending` prints the full list).

## 12. Testing your backend against the contract

Point the contract tests at your staging API with a persona's token. They only send GETs:

```sh
CONTRACT_BASE_URL=https://staging.example.org/api/v1 CONTRACT_TOKEN=<access token> pnpm test:contract
```

They fetch `/me`, `/me/footprint`, `/admin-areas`, `/home`, the Rajbari district core, its
four chapters and offices, its stories, awards and documents, and `/me/submissions`, and
validate each response against the schema. They also check that a missing district is a
problem+json 404 echoing `X-Request-Id`, and that an unknown query parameter is 400
`unknown_parameter`. Set `CONTRACT_DISTRICT` to test another district. The full definition
of done for integration is ARCHITECTURE §10.

## 13. Open questions

These are not settled; the contract carries a proposal or a placeholder for each.

1. **Does the national office count include CSPs?** The home example uses 3,316 offices (the
   KML count, CSPs included, as the design shows). Without the 134 CSPs it is 3,182. Which
   number does BRAC want on home, and should `branch_count` everywhere follow the same rule?
2. **999 is not E.164.** `Phone` only accepts E.164, so the national emergency number 999
   (proposed as a constant row on every district, D11 in the design review) can't be sent as
   a contact. If BRAC approves the row, either the client hard-codes it, or `Phone` gains a
   short-code form (for example `^[0-9]{3,5}$`).
3. **Reject reasons and footprint visibility are proposals.** `RejectReason` (duplicate,
   not_verifiable, out_of_scope, consent_missing, inappropriate, other) and
   `FootprintVisibility` (private, supervisor, leaderboard) need BRAC's confirmation.
4. **Where do published learning posts appear?** A `public_after_review` post goes through
   the review queue, but no reader endpoint returns approved learning posts yet (a district
   strip, a stories type, or a feed). The contract has no place for them until BRAC decides.
5. **Proposed error copy.** Messages marked `# proposed` in `api/errors.yaml`, and the English
   field messages in `examples/errors.yaml`, are app copy waiting for Mir's review.
6. **English in the examples.** The English values in the examples are illustrative
   translations, not BRAC data. Real English text arrives only when BRAC supplies it; until
   then `en` is `null`.

## 14. From the mock API to your backend

Until your server exists, the front end runs against the mock API in `mocks/` (MSW 3; how to
run it: `docs/handoff/DEV-SETUP.md`, Mock API). It implements this contract with BRAC's
fixtures, so switching to your server changes no UI code:

1. **Build without `VITE_API_MODE`.** Production builds never contain the mock (`pnpm build`
   fails if MSW or the mock auth adapter reaches `dist/`).
2. **Set `VITE_API_BASE_URL`** to your API, or leave the default `/api/v1` and serve the API on
   the app's origin (recommended: no CORS, and the cookie/BFF mode needs it). On another
   origin, allow the app origin with the request headers in §4 (plus `Authorization`,
   `Content-Type`, `If-None-Match`) and expose `X-Request-Id`, `ETag` and `Retry-After`.
3. **Pick the auth adapter** with `VITE_AUTH_ADAPTER=oidc` or `cookie` (§3). Reject the mock's
   `Bearer mock.<persona>` tokens.
4. **Run the contract tests against staging** (§12).

The mock is a working reference: `pnpm mock:serve` answers on http://127.0.0.1:9090/api/v1
(send `Authorization: Bearer mock.staff`, or another persona from DEV-SETUP), and each
endpoint's rules (filters, ordering, validation, which capability it needs) read plainly in
`mocks/core/*.ts`. `tests/contract/mock-api.test.ts` checks every mock response against the
spec. Behaviour your server should match:

- problem+json with `code` and `request_id` on every error, and `X-Request-Id` echoed on every
  response;
- `ETag` and `Cache-Control: private, no-cache` on GETs, 304 on a matching `If-None-Match`;
- 400 `unknown_parameter` for an unknown query parameter;
- `Idempotency-Key` on POST: the stored response for the same body, 422
  `idempotency_key_reused` for a different one;
- 401 `unauthenticated` without a valid session; on `GET /me` and `PATCH /me/prefs`, 403
  `account_not_permitted` for an SSO account without directory access; 403 `forbidden` for a
  missing capability;
- 404 `not_found` for data that does not exist yet (the chapters of a content-coming district);
- `Retry-After` on 429 and 503;
- restricted documents left out of lists for users who can't download them; short-lived
  download URLs; files served with `Content-Disposition: attachment` and
  `X-Content-Type-Options: nosniff`.

Mock-only, never on your server: the `X-Demo-Pending` header (§11), the `/__mock/*` control
endpoints, the `/mock-media/*` placeholder files, and the failure-injection inputs
(`X-Mock-Delay`, `X-Mock-Fail`, `__delay`, `__fail`; the client never sends them).
