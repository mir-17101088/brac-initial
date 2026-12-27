# data-pipeline

Build-time data jobs (Node 24, TypeScript run directly by Node's type stripping); nothing here
runs in the browser. Owner: F3 (`fonts/` subsetting: F2). Inputs: `sources/` (see its README).

## Run

```sh
pnpm data:build      # everything, in order (~25 s): node data-pipeline/run-all.ts
pnpm data:name-fit   # one step (also data:admin, data:kml, data:geo, data:search, data:images,
                     # data:fixtures, data:placeholders, data:validate)
pnpm data:pending    # what BRAC still has to send or confirm (placeholders.json)
pnpm data:test       # the pipeline's tests only
```

BRAC's files go in `sources/` by the naming rules in `docs/handoff/BRAC-INTAKE.md`; one
`pnpm data:build` then rebuilds everything and fails if anything breaks the API contract.
Working choices for BRAC's open questions are constants in `choices.ts`
(`docs/handoff/BRAC-QUESTIONS.md`).

`run-all.ts` runs the steps in dependency order; give it step names to run a subset
(`node data-pipeline/run-all.ts name-fit fixtures`). Each step also runs on its own
(`node data-pipeline/geo/build.ts`) once the earlier steps' outputs exist.

| Step             | Writes                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------- |
| 1 `admin-master` | `out/admin-master.json`, `reports/bangla-names.md`                                           |
| 2 `kml-import`   | `out/offices.json` (git-ignored), `reports/data-quality.md`                                  |
| 3 `geo`          | `out/geo/*`, `reports/geo-sizes.md` (~12 s, mapshaper)                                       |
| 4 `search-index` | `out/search-index.json`                                                                      |
| 5 `name-fit`     | `out/name-fit.json`, `reports/name-fit.md`                                                   |
| 6 `images`       | `out/media.json`; AVIF, WebP and JPEG variants and PDFs in `out/media/` (git-ignored); sharp |
| 7 `fixtures`     | `mocks/fixtures/*` (contract-validated; a core for all 64 districts), `reports/fixtures.md`  |
| 8 `placeholders` | `placeholders.json` (every pending value), `mocks/demo-pending.json` (X-Demo-Pending)        |
| 9 `validate`     | nothing: checks fixtures, map files, search index and media against the contract             |

Tests: `pnpm test` (Vitest includes `data-pipeline/**/*.test.ts`; source-based tests skip when
the git-ignored sources or outputs are missing). The fixture tests fail when the committed
fixtures differ from a fresh build, and validate every served pipeline output (geo, search
index) against the contract.

## Status (21 Oct 2026)

| Step                                                     | State                                                                                    |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1 Admin master                                           | Done. 525 of 595 upazila Bangla names mined (12 more are spelling ties), 64/64 districts |
| 2 KML import + data-quality report                       | Done                                                                                     |
| 3 Geo (national / district / upazila, marks, neighbours) | Done, all files within 30 KB gz                                                          |
| 4 Search index                                           | Done, 64.1 KB gz                                                                         |
| 5 Name-fit (Anek Bangla, wdth 75–100)                    | Done on the source TTF; re-run on F2's subset (`--font`)                                 |
| 6 CSV → Rajbari fixtures                                 | Done: 19 files, contract-valid, 4 placeholders                                           |
| 6–9 Images, 64 cores, placeholder registry, validate     | Done (F2b): 82 fixture files, 256 registry entries, sharp tested on generated images     |

## Dependencies

mapshaper and subset-font (ARCHITECTURE §1); harfbuzzjs 1.6.3 as a direct devDependency
(orchestrator OK, build time only) for shaping in name-fit; sharp 0.35.5 (Decision 15, build
time only, prebuilt binaries) for the images step.

## Committed vs git-ignored outputs

Committed: `out/admin-master.json`, `out/geo/{national,marks,neighbours}.json`, `out/geo/marks.svg`,
`out/search-index.json`, `out/name-fit.json`, `out/media.json`, `reports/*`, `placeholders.json`,
`mocks/fixtures/` and `mocks/demo-pending.json`. Git-ignored (over ~1 MB, rebuilt by the scripts):
`out/offices.json` (~2.6 MB), `out/geo/districts/` and `out/geo/upazila/` (128 files, ~4.8 MB raw),
`out/media/` (photo variants and PDFs), and BRAC's originals in `sources/photos/` and `sources/reports/`.
