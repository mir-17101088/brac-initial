# Start here: the district app

For Asif, who builds the back end. The front end is finished as a demo: every screen works against a mock API that follows the written contract. Replace the mock with the real API and nothing in the screens has to change.

## Run it

| What                        | How                                                                                                                                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| See the demo                | Double-click `OPEN-DEMO.cmd`, or `pnpm demo`. It builds the app, serves app and mock API on port 8090, and prints an address for phones on the same Wi-Fi (Windows may ask to let Node through the firewall) |
| Put the demo online         | `pnpm build:demo` writes plain files to `dist/web` with the sample answers inside the page; `vercel.json` runs it on Vercel. Never for the real app: that is `pnpm build`                                    |
| Work on it                  | `VITE_API_MODE=mock VITE_AUTH_ADAPTER=mock pnpm dev`: hot reload, mock API inside the browser                                                                                                                |
| Work on it against your API | `API_PROXY=http://localhost:3000 VITE_AUTH_ADAPTER=mock pnpm dev`: `/api` goes to your server                                                                                                                |
| Check it                    | `pnpm typecheck`, `pnpm lint`, `pnpm test`; with the demo running: `python tests/tools/flows.py --base http://localhost:8090`                                                                                |

Node 24 and pnpm (`corepack enable`), then `pnpm install`. If your computer says `pnpm` is not found, write `corepack pnpm` instead, for example `corepack pnpm demo`.

## Where things are

```
src/app/            start-up, routes, sign-in pages, the frame (header, bar, map) in shell/AtlasShell.tsx
src/features/       one folder per place: home, play, route, map, district, find, me, contribute
src/ui/atlas/       the map engine (canvas) and its React side; a page asks for a view with useStage()
src/ui/kit/         buttons, chips, search field, icons
src/api/            the only code that calls the API; types are generated from the contract
src/lib/travel/     finds the way by road, rail or launch, in the browser
api/                the contract (OpenAPI): paths/atlas.yaml, schemas/atlas.yaml and the rest
mocks/              the mock back end; mocks/handlers/atlas.ts is the reference for every rule
public/geo, photos  map files and pictures, served as plain files
```

The other folders in `src/ui/`, `src/styles/tokens.css` and `base.css`, and the five `brac-*.woff2` fonts belong to an earlier design. No screen uses them; they can be deleted together with their tests.

## Endpoints the app calls

All under `/api/v1`. Shapes and examples: `api/paths/atlas.yaml` and `api/schemas/atlas.yaml`, unless another file is named.

| Endpoint                                                                        | Used for                                                                  |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `GET /me`, `PATCH /me/prefs` (`me.yaml`)                                        | Who is signed in, their posting district, theme                           |
| `GET /atlas`                                                                    | All 64 districts: outline, counts, neighbours, one photo. Cache for a day |
| `GET /service-points/map`                                                       | Every office as a short row (about 45 KB compressed)                      |
| `GET /service-points/search?q=`, `GET /service-points/{id}`                     | Search by name, code, Bangla area or kind of office; one office           |
| `GET /districts/{id}/service-points`, `GET /districts/{id}/guide`               | A district's offices; its text (404 when BRAC has sent none)              |
| `GET /geo/districts/{id}` (`geo.yaml`), `GET /admin-areas` (`areas.yaml`)       | Finer outline with upazilas; their Bangla names                           |
| `GET /game/today`, `POST /game/rounds`, `POST /game/rounds/{id}/guesses`        | The daily round, a practice round, a guess                                |
| `GET /game/board`, `PUT /game/board`                                            | This week's list; hide my name                                            |
| `GET /me/footprint`, `PUT` and `DELETE /me/footprint/{district_id}` (`me.yaml`) | Districts I have visited                                                  |
| `GET /me/corrections`, `POST /me/corrections`                                   | Corrections from colleagues, waiting for review                           |

After changing the contract run `pnpm api:gen`. To check your own server against it: `CONTRACT_BASE_URL=https://.../api/v1 CONTRACT_TOKEN=... pnpm test:contract` (reads only).

## From mock to real

1. Build with `VITE_API_BASE_URL` (default `/api/v1` on the same address) and without `VITE_API_MODE`. `pnpm build` fails if mock code slips in.
2. Sign-in: `VITE_AUTH_ADAPTER=oidc` with `VITE_OIDC_ISSUER` and `VITE_OIDC_CLIENT_ID`, or `cookie` for a server session. Details: `docs/handoff/DEV-SETUP.md`, code in `src/auth/`. The "open without sign-in" shortcut (`src/app/demo.ts`) exists only in mock builds.
3. Serve `index.html` for every address that is not a file, compress JSON and JS, and give `/assets/*` a long cache.
4. "My location" and the share sheet need https (or localhost).

## Game rules the server must keep

- One round per day for everyone, changing at midnight in Dhaka. Five clues, hardest first; the fifth is the outline.
- **The answer never leaves the server while the round is open.** `area` lists the districts still lit (64, 32, 16, 8, 4); the answer is always inside, and never simply in the middle.
- Solved on clue 1 gives 5 points, on clue 5 gives 1. A wrong guess, or asking for the next clue, opens one more. A round that is over accepts no more guesses.
- The weekly list counts the daily round only and starts again every Sunday. Equal points share a place. A hidden name is hidden from everyone else.
- Practice rounds never score. The two short games keep a personal best on the phone and never reach the server.

## Rebuilding data

- Roads, railways, rivers: `node data-pipeline/travel/fetch.mjs` (OpenStreetMap, about 55 MB), then `node data-pipeline/travel/build.ts`; `check.ts` prints real pairs to compare. Launch routes and speeds are set by hand in `build.ts` and `src/lib/travel/plan.ts`.
- Offices and district text: `node data-pipeline/atlas/from-design.mjs` turns BRAC's workbook (as prepared in `../design-options-v3/shared`) into the demo's answers. In the real app they come from your database. Two rules in that script belong in your import too: Bangla area names (`area-names.mjs`, one spelling per place), and an approximate position outside its own district counts as unknown.

## Licences

- Map lines: © OpenStreetMap contributors, ODbL. The credit must stay visible: `src/ui/atlas/MapCredit.tsx` puts it on the route map and the map page, and home has it at the bottom.
- Photos: Wikimedia Commons, each with name and licence in `Photo.credit`, shown under the picture. They are stand-ins until BRAC sends its own.
- Anek Bangla font: SIL Open Font Licence (`public/fonts/AnekBangla-OFL.txt`).

## What is sample data

The names and points on the weekly list, the five visits already marked, the signed-in person, every photo, and Tangail's text (a draft, labelled so). Rajbari's text is BRAC's own, word for word. Office positions are BRAC's; those marked approximate say so in the app and never count along a route. Bangla area names were written by hand and need one look from BRAC.

## Known gaps

- No service worker yet: the app keeps working when the line drops, but doesn't open from nothing without internet.
- "Yesterday's district" and "this week's answers" need new fields in the contract.
- Distances are measured on the mapped lines and times use average speeds, always shown as a range. Launch times, train times and fares are not in the app.
- **The Sundarbans and Kaptai Lake are missing from the map**, and the great rivers are drawn from their centre lines with typical widths. The first download left out the outlines of large areas; `fetch.mjs` now asks for them. The new download waits for Mir's yes. After that: `node data-pipeline/travel/fetch.mjs forest water`, then `node data-pipeline/travel/build.ts`, then look at the south-west and at Rangamati.
- 62 districts have no text from BRAC yet; their pages show what the office list can tell.
- Six daily clues exist, so the game repeats after six days. BRAC needs to write more (`mocks/fixtures/atlas/clues.json` shows the form).
