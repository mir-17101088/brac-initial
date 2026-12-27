# fixtures

Step 7 of the pipeline (ARCHITECTURE §10 item 2). Turns BRAC's demo CSV and the pipeline's
outputs into mock-API responses in `mocks/fixtures/`, one JSON file per response, laid out like
the API paths, with `manifest.json` mapping each API path to its file and schema. F7's mock
server serves them; `tests/contract/spec.ts` validates every one against `api/openapi.yaml`
before it is written (the build fails on any mismatch).

```sh
node data-pipeline/fixtures/build.ts   # needs out/offices.json, out/geo/*, out/name-fit.json
```

What is in it: admin areas (8 divisions, 64 districts, 595 upazilas, the programme glossary),
home, a district core for all 64 districts (Rajbari's from the CSV; the other 63 "content
coming", CR-5: tagline null, every chapter `has_content: false`, dated by the KML), Rajbari's
four chapters (CSV rows 1-12), Rajbari's 35 offices and Dhaka's 197 (for scale), Rajbari's
stories (none yet), award winner and reports, the national, Rajbari and Dhaka map files, and
the search index. Photos and report PDFs come from `out/media.json` (the images step) by slot
id: `hero_<district>`, and the `prg_`, `ins_`, `plc_`, `fod_`, `awd_` and `doc_` ids the
fixtures carry. A slot with media gets it, and its placeholder goes.

Rules (`content.ts`):

- CSV text is verbatim. Lines are parsed in NFC (the CSV and the admin master encode ড়, য়
  and ো differently), and every string is mapped back to the CSV's own code points.
- A structured field read from prose (a split list, a hazard level from "উচ্চ ঝুঁকি", a phone in
  E.164) is a derived value, listed in `reports/fixtures.md` with how it was read.
- What the CSV does not supply is null. English is null except names from upazila.json or the
  KML. The four fields the contract requires but nobody has supplied (the three report PDFs
  and the district portal URL) are placeholders, listed in `manifest.json` and the report.
- `updated_at` and Metric `as_of` come from the source file dates (`SOURCE_DATES`), so a
  rebuild gives the same files. The test suite fails if the committed fixtures are stale.
- `manifest.json` also carries `derived` (how each structured value was read). The
  placeholders step turns placeholders, derived values, empty photo slots, missing
  translations and the content-coming districts into `data-pipeline/placeholders.json`.
