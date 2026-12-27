// @vitest-environment node
// The placeholder registry is built only from committed files (fixtures, manifest, media.json),
// so every test here runs on CI too.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { emptyMedia, readMedia } from '../images/build.ts';
import {
  buildRegistry,
  DEMO_PENDING_FILE,
  demoPending,
  derivedPointers,
  HEADER_KINDS,
  KINDS,
  matchPattern,
  pointerOf,
  readFixture,
  readManifest,
  REGISTRY_FILE,
  resolvePointer,
  type DemoPending,
  type Registry,
} from './build.ts';
import { formatPending } from './report.ts';

const manifest = readManifest();
const cache = new Map<string, unknown>();
const read = (f: string) => {
  if (!cache.has(f)) cache.set(f, readFixture(f));
  return cache.get(f);
};
const committed = JSON.parse(readFileSync(REGISTRY_FILE, 'utf8')) as Registry;
const header = JSON.parse(readFileSync(DEMO_PENDING_FILE, 'utf8')) as DemoPending;

describe('JSON pointers', () => {
  const doc = { a: [{ b: 1 }, { b: 2 }], 'x/y': { '~z': 3 } };
  it('resolve, escape and match patterns', () => {
    expect(resolvePointer(doc, '/a/1/b')).toBe(2);
    expect(resolvePointer(doc, pointerOf(['x/y', '~z']))).toBe(3);
    expect(pointerOf(['x/y', '~z'])).toBe('/x~1y/~0z');
    expect(resolvePointer(doc, '/a/2/b')).toBeUndefined();
    expect(resolvePointer(doc, '/a/b')).toBeUndefined();
    expect(matchPattern(doc, '/a/*/b').map((m) => m.value)).toEqual([1, 2]);
  });
});

describe('placeholders.json', () => {
  it('is current: a fresh build from the committed fixtures equals it (run pnpm data:placeholders)', () => {
    expect(committed).toEqual(buildRegistry(manifest, read, readMedia()));
  });

  it('mocks/demo-pending.json is current', () => {
    expect(header).toEqual(demoPending(committed));
  });

  it('every entry is complete and points at a real value', () => {
    for (const e of committed.entries) {
      expect(KINDS).toContain(e.kind);
      expect(e.supply.length, `${e.file} ${e.pointer}`).toBeGreaterThan(10);
      expect(e.path, e.file).toMatch(/^\//);
      const doc = read(e.file);
      if (e.pointer.includes('*')) {
        const hits = matchPattern(doc, e.pointer);
        expect(hits.length, `${e.file} ${e.pointer}`).toBeGreaterThanOrEqual(e.count);
        expect(hits.map((h) => h.value)).toContainEqual(e.value);
      } else {
        expect(e.count).toBe(1);
        expect(resolvePointer(doc, e.pointer), `${e.file} ${e.pointer}`).toEqual(e.value);
      }
    }
  });

  it('the summary adds up', () => {
    for (const k of KINDS) {
      const es = committed.entries.filter((e) => e.kind === k);
      expect(committed.summary[k]).toEqual({
        entries: es.length,
        values: es.reduce((s, e) => s + e.count, 0),
      });
    }
  });

  it('lists each of the 63 content-coming districts and every empty photo slot', () => {
    const cores = manifest.fixtures.filter((f) => f.schema === 'DistrictCore');
    expect(cores).toHaveLength(64);
    const coming = committed.entries.filter((e) => e.kind === 'district-content');
    expect(coming).toHaveLength(63);
    expect(coming.map((e) => e.file)).not.toContain('districts/82.json');
    const heroes = committed.entries.filter(
      (e) => e.kind === 'photo' && e.pointer === '/hero_image',
    );
    const withPhoto = cores.filter(
      (c) => (read(c.file) as { hero_image: unknown }).hero_image !== null,
    ).length;
    expect(heroes.length + withPhoto).toBe(64);
    for (const e of committed.entries.filter((x) => x.kind === 'photo' && x.value === null)) {
      expect(e.expected_file).toMatch(/^photos\/(hero|prg|ins|plc|fod|awd)_[0-9_]+\.jpg$/);
    }
  });

  it('a missing PDF names its file; the portal URL is a url placeholder', () => {
    for (const p of manifest.placeholders) {
      const e = committed.entries.find((x) => x.file === p.file && x.pointer === p.pointer);
      expect(e?.kind, p.pointer).toBe(p.pointer.endsWith('/file') ? 'pdf' : 'url');
      if (e?.kind === 'pdf') expect(e.expected_file).toMatch(/^reports\/doc_\d{2}_\d{4}_\w+\.pdf$/);
    }
  });

  it('every derived value in the manifest is placed', () => {
    const demo = '82';
    for (const d of manifest.derived) {
      const at = derivedPointers(d, demo, read);
      expect(at.length, d.field).toBeGreaterThan(0);
      for (const a of at) {
        expect(resolvePointer(read(a.file), a.pointer), `${d.field} → ${a.pointer}`).toBeDefined();
        expect(
          committed.entries.some(
            (e) => e.kind === 'derived' && e.file === a.file && e.pointer === a.pointer,
          ),
        ).toBe(true);
      }
    }
  });

  it('drops a photo once media fills its slot', () => {
    const without = buildRegistry(manifest, read, emptyMedia());
    const fakeRead = (f: string) =>
      f === 'districts/01.json'
        ? { ...(read(f) as object), hero_image: { id: 'img_hero_01', variants: [] } }
        : read(f);
    const withHero = buildRegistry(manifest, fakeRead, emptyMedia());
    const has = (r: Registry) =>
      r.entries.some((e) => e.file === 'districts/01.json' && e.kind === 'photo');
    expect(has(without)).toBe(true);
    expect(has(withHero)).toBe(false);
  });
});

describe('X-Demo-Pending (mocks/demo-pending.json)', () => {
  it('carries only the header kinds, as ASCII kind:pointer items under 4 KB', () => {
    for (const [file, value] of Object.entries(header.files)) {
      expect(value.length, file).toBeLessThan(4096);
      expect(/^[\x20-\x7e]+$/.test(value), file).toBe(true);
      for (const item of value.split(', ')) {
        const [kind, pointer] = [
          item.slice(0, item.indexOf(':')),
          item.slice(item.indexOf(':') + 1),
        ];
        expect(HEADER_KINDS).toContain(kind);
        expect(resolvePointer(read(file), pointer), `${file} ${pointer}`).toBeDefined();
      }
    }
  });

  it('marks the Rajbari PDFs, the guessed portal URL and a content-coming district', () => {
    expect(header.files['districts/82/chapters/brac.json']).toContain(
      'pdf:/documents/latest/0/file',
    );
    expect(header.files['districts/82/chapters/district.json']).toContain(
      'url:/intro/gov_portal_url',
    );
    expect(header.files['districts/01.json']).toBe('district-content:/tagline, photo:/hero_image');
  });
});

describe('pnpm data:pending', () => {
  it('prints the summary and the files to send', () => {
    const text = formatPending(committed);
    expect(text).toMatch(/district-content\s+63/);
    expect(text).toContain('hero_01.jpg');
    expect(text).toContain('doc_82_2024_district.pdf');
    expect(formatPending(committed, 'pdf')).not.toContain('hero_01.jpg');
  });
});
