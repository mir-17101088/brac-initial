// X-Demo-Pending for the mock server (F7). The data pipeline writes mocks/demo-pending.json
// (data-pipeline/placeholders/build.ts): for each fixture file that still holds values BRAC
// has not supplied, the header value as comma-separated `kind:pointer` items. The handler
// that serves a fixture adds these headers; the client outlines the values in demo builds
// (src/api/pending.ts, API-CONTRACT §11 CR-5). The real backend never sends the header.
//
//   return HttpResponse.json(body, { headers: demoPendingHeaders('districts/82.json') });
import data from './demo-pending.json';

interface DemoPendingFile {
  v: 1;
  header: string;
  /** Fixture file (relative to mocks/fixtures/) → header value. */
  files: Record<string, string>;
}

const demo = data as DemoPendingFile;

/** "X-Demo-Pending". */
export const DEMO_PENDING_HEADER = demo.header;

/** The header value for a fixture file, or null when nothing in it is pending. */
export function demoPendingValue(file: string): string | null {
  return Object.prototype.hasOwnProperty.call(demo.files, file) ? (demo.files[file] ?? null) : null;
}

/**
 * Headers to add to the response that serves `file` (a path relative to mocks/fixtures/, as
 * in manifest.json): `{ 'X-Demo-Pending': '…' }`, or `{}` when nothing in it is pending.
 */
export function demoPendingHeaders(file: string): Record<string, string> {
  const value = demoPendingValue(file);
  return value ? { [DEMO_PENDING_HEADER]: value } : {};
}

/** Every fixture file that carries the header (for tests and the mock server's index). */
export function demoPendingFiles(): string[] {
  return Object.keys(demo.files);
}
