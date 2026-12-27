# data-pipeline/sources

Read-only copies of the raw inputs. Owner: F3. The pipeline reads them; nothing writes here.

| File | Size | Committed | Where it comes from |
| --- | --- | --- | --- |
| `BRAC Microfinance Branch Map.kml` | ~7.4 MB, 3,316 placemarks | No (git-ignored) | BRAC's Google My Maps export "BRAC Microfinance Branch Map" (Branch Survey 2026 location registry), as supplied to Mir. |
| `upazila.json` | ~11.3 MB, 595 polygons (GeoJSON FeatureCollection) | No (git-ignored) | Upazila and city-thana boundaries with BBS `GeoCode`, `Division`, `District`, `Upazila`, `Area` (km²), `CntLat`/`CntLong`, as supplied to Mir. |
| `VISUAL DISTRICT DIRECTORY front design demo.csv` | ~13 KB | Yes | BRAC's demo content for Rajbari (15 sections), as supplied to Mir. |
| `photos/<slot id>.jpg` (+ `<slot id>.json`) | per photo | No (git-ignored) | BRAC's photos, named by slot (`hero_82`, `prg_82_1`…). Rules: `docs/handoff/BRAC-INTAKE.md`. |
| `reports/<document id>.pdf` (+ `.json`) | per report | No (git-ignored) | BRAC's report PDFs (`doc_82_2024_district`…). Rules: `docs/handoff/BRAC-INTAKE.md`. |

## How to place them

1. Get the two large files from Mir (the project folder `Desktop/Brac/` holds the originals).
2. Copy them into this folder with exactly the names above (spaces included).
3. They stay out of git through `data-pipeline/sources/.gitignore`. Never commit them.

When BRAC sends a new KML or boundary file, replace the file here under the same name and re-run the
pipeline. Photos and PDFs drop into `photos/` and `reports/` by name. The generated outputs are
committed; the raw files are not. `pnpm data:pending` lists what is still missing.
