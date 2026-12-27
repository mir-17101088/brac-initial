# BRAC intake: what to send and how it goes in

This is for whoever receives BRAC's files: Mir, or the backend developer later. BRAC's files
go into one folder, one command rebuilds everything from them, and a second command lists
what is still missing. No code changes are needed for the files this page covers. The two
gaps at the end are the exceptions.

## In short

1. Put the files in `data-pipeline/sources/`, named as below.
2. Run `corepack pnpm data:build`. It takes about 25 seconds and rebuilds the admin areas,
   offices, maps, search index, name fitting, photos and PDFs, the mock API responses and
   the placeholder list, then checks all of it against the API contract. It stops with a
   message if anything breaks the contract.
3. Run `corepack pnpm data:pending` to see what BRAC still has to send or confirm. Add
   `--kind photo` (or `pdf`, `url`, `derived`, `district-content`, `translation`, `optional`)
   for one kind, or `--json` for the raw list.
4. Commit what the build regenerated: `mocks/fixtures/`, `data-pipeline/out/*.json`,
   `data-pipeline/reports/`, `data-pipeline/placeholders.json` and `mocks/demo-pending.json`.
   Never commit BRAC's raw files. The KML, the boundary file, `photos/` and `reports/` are
   git-ignored. Only the demo CSV is committed.

`corepack` is only needed on a machine where `corepack enable` has not been run (it needs
admin rights on Windows). Otherwise `pnpm data:build` works the same way.

## What to send

| What                               | Format                                                                                                           | File in `data-pipeline/sources/`                  | Notes                                                                                                                                                                   |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branch and office registry         | KML, the Google My Maps export "BRAC Microfinance Branch Map"                                                    | `BRAC Microfinance Branch Map.kml`                | Replace the file under the same name. Today's file has 3,316 placemarks. Addresses are cut at about 100 characters, so please send full ones (the contract allows 250). |
| Upazila boundaries                 | GeoJSON FeatureCollection with `GeoCode`, `Division`, `District`, `Upazila`, `Area` (km²) and `CntLat`/`CntLong` | `upazila.json`                                    | Replace under the same name. Today's file has 595 units.                                                                                                                |
| District content                   | CSV, UTF-8, in the demo CSV's format: a title row, a header row, then sections "1." to "15."                     | `VISUAL DISTRICT DIRECTORY front design demo.csv` | Only the third column (the text) is content. Text is used verbatim. See gap 1 below: only one district's CSV is read today.                                             |
| Photos                             | JPEG, PNG, WebP or TIFF, colour (sRGB is best), the largest original available                                   | `photos/<slot id>.jpg` and optional `.json`       | One photo per slot. The slot id is the file name (below).                                                                                                               |
| Report PDFs                        | PDF                                                                                                              | `reports/<document id>.pdf` and optional `.json`  | The document id is the file name (below).                                                                                                                               |
| Bangla names of offices and unions | None yet                                                                                                         | None yet                                          | See gap 2 below.                                                                                                                                                        |

## Photos

Name each photo by the slot it fills: `photos/<slot id>.<jpg|jpeg|png|webp|tif|tiff>`. The
slot id is the id of the thing the photo belongs to, as the data carries it. `corepack pnpm
data:pending --kind photo` lists every empty slot with the file name it expects.

| Slot        | Slot id                                  | Ratio | Minimum width | Used for                                                  |
| ----------- | ---------------------------------------- | ----- | ------------- | --------------------------------------------------------- |
| Hero        | `hero_<district id>`, e.g. `hero_82`     | 3:4   | 1680 px       | District hero: full-bleed on phones, 58% width on desktop |
| Programme   | `prg_<district id>_<n>`, e.g. `prg_82_1` | 4:5   | 1200 px       | Programme feature                                         |
| Award       | `awd_<district id>_<year>_<n>`           | 4:5   | 1200 px       | Award winner portrait                                     |
| Place       | `plc_<district id>_<n>`                  | 4:5   | 1200 px       | Place card                                                |
| Food        | `fod_<district id>_<n>`                  | 4:5   | 1200 px       | Food card                                                 |
| Institution | `ins_<district id>_<n>`                  | 1:1   | 480 px        | Institution thumbnail (96–120 px)                         |

District ids are BBS codes (Rajbari is `82`; `corepack pnpm data:pending --kind photo` shows
each district's hero file). The crop follows the focal point, so the photo does not have to
be cut to the ratio. A narrower photo than the minimum is still used, but it is listed as a
warning. Brand originals at 4000×3000 are ideal.

Each photo can have a sidecar with the same name and `.json`, for example
`photos/hero_82.json`:

```json
{
  "alt": { "bn": "<what the photo shows, in Bangla>", "en": "<the same in English, or null>" },
  "credit": "<photographer or BRAC>",
  "focal": { "x": 0.5, "y": 0.4 },
  "consent_on_file": true
}
```

- `alt`: what the photo shows, for screen readers. Bangla is required, English optional, up to
  200 characters each. Without it a placeholder alt is used and the photo stays on the
  pending list.
- `credit`: up to 80 characters. Without it the photo stays on the pending list.
- `focal`: the point to keep in view when the photo is cropped, from 0 to 1 across and down.
  The default is the centre.
- `consent_on_file`: `true` only when BRAC holds consent from the people in the photo. The
  server must not publish a photo of people without it.

The build makes AVIF, WebP and JPEG copies at 360, 480, 800, 1200 and 1680 px (never wider
than the original) and records each photo's size, dominant colour, alt text and credit.

## Report PDFs

Name each PDF by its document id: `reports/<document id>.pdf`, where the id is
`doc_<district id>_<year>_<scope>`. Today three are named in the demo CSV (row 5) and are
waiting for their files:

- `doc_82_2024_district.pdf`: রাজবাড়ী বার্ষিক প্রতিবেদন ২০২৪
- `doc_82_2024_division.pdf`: ঢাকা বিভাগীয় বার্ষিক প্রতিবেদন ২০২৪
- `doc_82_2023_division.pdf`: ঢাকা বিভাগীয় বার্ষিক প্রতিবেদন ২০২৩

Each PDF can have a sidecar, for example `reports/doc_82_2024_district.json`:

```json
{ "access": "staff", "language": "bn" }
```

- `access`: `public`, `staff` or `restricted`. A restricted report is listed but has no
  download link. Without a sidecar `public` is assumed and a warning is shown.
- `language`: `bn` (the default) or `en`.

The build copies each PDF with its size and page count.

## How to check the result

- `corepack pnpm data:build` prints one line per step and lists any warnings (a photo too
  small, no alt text, no consent, an unknown file name, a PDF with no access tier).
- `corepack pnpm data:pending` prints what is still missing, by kind: districts with no
  content yet, photo slots, PDFs, links, values read from the CSV's prose that BRAC should
  confirm, missing translations and Bangla names, and optional fields.
- In a demo build (`VITE_SHOW_PENDING=1`), the app outlines each value still pending with a
  dashed magenta line, so reviewers can see what BRAC has not sent.
- `corepack pnpm test` checks that the committed outputs match a fresh build.

## Known gaps

1. **Only Rajbari's CSV is read today.** The pipeline reads one district CSV, the demo file,
   for Rajbari (district `82`). The other 63 districts show the "content coming" state from
   the KML and boundary data alone. Before BRAC's content for more districts can drop in
   without a code change, the fixtures step needs a loop over one CSV per district (for
   example `sources/content/<district id>.csv`), with the placeholders and derived values
   kept per district. Until then a new district's CSV needs a small code change in
   `data-pipeline/fixtures/build.ts` (`DEMO_DISTRICT`).
2. **No intake path yet for Bangla office, union and upazila names.** The KML has English
   office and union names only, and the pipeline mined Bangla names for 525 of the 595
   upazilas from the KML's Bangla addresses (70 are still missing; see
   `data-pipeline/reports/bangla-names.md`). Until BRAC's Bangla names can be read in, those
   names show in English. A suggested design: an optional `sources/names-bn.csv` with the
   columns `id,name_bn`, read by the KML import and admin master steps.

English translations of BRAC's Bangla text have no intake path either: the CSV carries one
language. Until one exists, the English interface shows BRAC's Bangla text where the English
is missing.
