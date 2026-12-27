// The mock-side X-Demo-Pending helper against the committed fixtures and the client's parser,
// so the pipeline (writer), the mock server (sender) and src/api/pending.ts (reader) agree.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isContentComing, parsePendingHeader, type Schema } from '../src/api/index.ts';
import manifest from './fixtures/manifest.json';
import {
  DEMO_PENDING_HEADER,
  demoPendingFiles,
  demoPendingHeaders,
  demoPendingValue,
} from './demo-pending.ts';

const fixtures = import.meta.glob<unknown>('./fixtures/**/*.json', {
  eager: true,
  import: 'default',
});
const fixture = (file: string): unknown => fixtures[`./fixtures/${file}`];
const manifestFiles = new Set(manifest.fixtures.map((f) => f.file));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('demoPendingHeaders', () => {
  it('gives the header for a fixture with pending values, and nothing otherwise', () => {
    expect(DEMO_PENDING_HEADER).toBe('X-Demo-Pending');
    expect(demoPendingHeaders('districts/01.json')).toEqual({
      'X-Demo-Pending': 'district-content:/tagline, photo:/hero_image',
    });
    expect(demoPendingHeaders('no/such/file.json')).toEqual({});
    expect(demoPendingValue('toString')).toBeNull();
  });

  it('names only fixture files, with items the client can read in full', () => {
    const files = demoPendingFiles();
    expect(files.length).toBeGreaterThan(60);
    for (const file of files) {
      expect(manifestFiles.has(file), file).toBe(true);
      const value = demoPendingValue(file) ?? '';
      expect(parsePendingHeader(value), file).toHaveLength(value.split(',').length);
    }
  });

  it('marks exactly the content-coming district cores (CR-5)', () => {
    const cores = manifest.fixtures.filter((f) => f.schema === 'DistrictCore');
    expect(cores).toHaveLength(64);
    for (const { file } of cores) {
      const core = fixture(file) as Schema<'DistrictCore'>;
      const coming = (demoPendingValue(file) ?? '').includes('district-content:/tagline');
      expect(isContentComing(core), file).toBe(coming);
    }
  });

  it('every item marks a value once the client notes it (demo build)', async () => {
    vi.stubEnv('VITE_SHOW_PENDING', '1');
    vi.resetModules();
    const pending = await import('../src/api/pending.ts');
    for (const file of demoPendingFiles()) {
      const body = JSON.parse(JSON.stringify(fixture(file))) as object;
      pending.notePending(body, demoPendingValue(file));
      for (const { kind, pointer } of pending.parsePendingHeader(demoPendingValue(file))) {
        const keys = pointer.slice(1).split('/');
        const last = keys.pop() ?? '';
        let parent: unknown = body;
        for (const k of keys) parent = (parent as Record<string, unknown>)[k];
        expect(pending.pendingKind(parent as object, last), `${file} ${pointer}`).toBe(kind);
      }
    }
  });
});
