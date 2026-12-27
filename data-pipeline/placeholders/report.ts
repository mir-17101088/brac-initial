// `pnpm data:pending`: what BRAC still has to send or confirm, from data-pipeline/placeholders.json.
//
//   pnpm data:pending                  summary, then every item except grouped translations
//   pnpm data:pending --kind photo     one kind (district-content, photo, pdf, url, derived,
//                                      translation, optional)
//   pnpm data:pending --json           the matching registry entries as JSON
import { slotOf, SLOTS } from '../images/build.ts';
import { arg, isMain } from '../lib/cli.ts';
import { readJson } from '../lib/io.ts';
import {
  KINDS,
  type PendingEntry,
  type PendingKind,
  REGISTRY_FILE,
  type Registry,
} from './build.ts';

const LABEL: Record<PendingKind, string> = {
  'district-content': 'districts with no content yet ("content coming")',
  photo: 'photo slots',
  pdf: 'report PDFs',
  url: 'links',
  derived: 'values read from CSV prose, for BRAC to confirm',
  translation: 'translations and Bangla names',
  optional: 'optional fields (hidden while empty)',
};

const pad = (s: string | number, n: number) => String(s).padEnd(n);
const lpad = (s: string | number, n: number) => String(s).padStart(n);

function details(kind: PendingKind, es: PendingEntry[]): string[] {
  switch (kind) {
    case 'district-content':
      return [
        `${es.length} districts, one CSV each in the demo CSV's format (data-pipeline/sources/):`,
        es.map((e) => e.supply.split(':')[0]).join(', '),
      ];
    case 'photo': {
      // One line per file to send (the award photo serves three responses).
      const byFile = new Map<string, PendingEntry>();
      for (const e of es)
        if (e.expected_file && !byFile.has(e.expected_file)) byFile.set(e.expected_file, e);
      const lines = [`Put these in data-pipeline/sources/photos/ (${byFile.size} files):`];
      for (const [file, e] of byFile) {
        const id = file.replace(/^photos\//, '').replace(/\.\w+$/, '');
        const slot = slotOf(id);
        const owner = /"([^"]+)"/.exec(e.supply)?.[1] ?? '';
        const need =
          e.value === null
            ? slot
              ? `${SLOTS[slot].ratio}, ≥ ${SLOTS[slot].minWidth}px`
              : ''
            : e.supply;
        lines.push(
          `  ${pad(file.replace(/^photos\//, ''), 26)} ${pad(slot ?? '', 12)} ${pad(owner, 30)} ${need}`,
        );
      }
      return lines;
    }
    case 'pdf':
      return [
        'Put these in data-pipeline/sources/reports/ (each with an optional .json for access and language):',
        ...es.map(
          (e) =>
            `  ${pad((e.expected_file ?? '').replace(/^reports\//, ''), 28)} ${/"([^"]+)"/.exec(e.supply)?.[1] ?? ''}`,
        ),
      ];
    case 'url':
    case 'derived':
      return es.map((e) => `  ${e.file} ${e.pointer}: ${e.supply}`);
    case 'translation':
    case 'optional':
      return es.map((e) => `  ${lpad(e.count, 5)} × ${e.file} ${e.pointer}: ${e.supply}`);
  }
}

export function formatPending(registry: Registry, kind?: PendingKind): string {
  const kinds = kind ? [kind] : KINDS;
  const out = [
    `BRAC content still pending (data-pipeline/placeholders.json, ${registry.entries.length} entries)`,
    '',
    ...KINDS.map((k) => {
      const s = registry.summary[k];
      const grouped = s.values !== s.entries ? ` (in ${s.entries} groups)` : '';
      return `  ${pad(k, 17)} ${lpad(s.values, 5)}  ${LABEL[k]}${grouped}`;
    }),
    '',
    'How to send each kind: docs/handoff/BRAC-INTAKE.md. After adding files, run: corepack pnpm data:build',
  ];
  for (const k of kinds) {
    const es = registry.entries.filter((e) => e.kind === k);
    if (!es.length) continue;
    out.push('', `## ${k}: ${LABEL[k]}`, ...details(k, es));
  }
  return out.join('\n');
}

export function main(): void {
  const registry = readJson<Registry>(REGISTRY_FILE);
  const k = arg('kind');
  if (k && !KINDS.includes(k as PendingKind))
    throw new Error(`--kind must be one of: ${KINDS.join(', ')}`);
  const kind = k as PendingKind | undefined;
  if (process.argv.includes('--json')) {
    const es = registry.entries.filter((e) => !kind || e.kind === kind);
    console.log(JSON.stringify(es, null, 2));
    return;
  }
  console.log(formatPending(registry, kind));
}

if (isMain(import.meta.url)) main();
