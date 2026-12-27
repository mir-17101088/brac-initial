// Where the pipeline reads and writes. Every step resolves paths through here.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PIPELINE_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const ROOT = path.dirname(PIPELINE_DIR);
export const SOURCES_DIR = path.join(PIPELINE_DIR, 'sources');
/** Generated outputs. Small ones are committed; see data-pipeline/README.md for which. */
export const OUT_DIR = path.join(PIPELINE_DIR, 'out');
export const REPORTS_DIR = path.join(PIPELINE_DIR, 'reports');
export const FIXTURES_DIR = path.join(ROOT, 'mocks', 'fixtures');

export const SOURCES = {
  kml: path.join(SOURCES_DIR, 'BRAC Microfinance Branch Map.kml'),
  upazilas: path.join(SOURCES_DIR, 'upazila.json'),
  csv: path.join(SOURCES_DIR, 'VISUAL DISTRICT DIRECTORY front design demo.csv'),
} as const;

export const OUT = {
  adminMaster: path.join(OUT_DIR, 'admin-master.json'),
  /** All 3,316 offices (~2 MB): git-ignored, rebuilt by `pnpm data:build`. */
  offices: path.join(OUT_DIR, 'offices.json'),
  joinSummary: path.join(OUT_DIR, 'join-summary.json'),
  geoDir: path.join(OUT_DIR, 'geo'),
  searchIndex: path.join(OUT_DIR, 'search-index.json'),
  nameFit: path.join(OUT_DIR, 'name-fit.json'),
} as const;

export const REPORT = {
  dataQuality: path.join(REPORTS_DIR, 'data-quality.md'),
  geoSizes: path.join(REPORTS_DIR, 'geo-sizes.md'),
  fixtures: path.join(REPORTS_DIR, 'fixtures.md'),
  nameFit: path.join(REPORTS_DIR, 'name-fit.md'),
} as const;
