// Reports (api/paths/content.yaml: /documents, /documents/{id}/download) and the placeholder
// files they point at (/mock-media/docs/<id>.pdf).
//
// The document set is every DocumentPage fixture (today only documents/district-82.json),
// deduplicated by id. With district_id the list holds that district's reports plus its
// division's and the national ones (the contract's rule); restricted rows are left out unless
// the caller holds doc.download:restricted. Order: year descending, then district, division,
// national.
import { http } from 'msw';
import type { Schema } from '../../src/api/types.ts';
import { db, FILES, MANIFEST } from '../db/index.ts';
import {
  json,
  MockProblem,
  paginateQuery,
  personaCan,
  pickedPending,
  queryInt,
  queryOne,
  requireCan,
  route,
} from './kit.ts';
import { placeholderPdf } from './pdf.ts';

type Document = Schema<'Document'>;
type DocumentPage = Schema<'DocumentPage'>;

interface Row {
  doc: Document;
  /** Where it came from, for X-Demo-Pending. */
  file: string;
  index: number;
}

const DOC_FILES = MANIFEST.filter((e) => e.schema === 'DocumentPage').map((e) => e.file);
const SCOPES = ['district', 'division', 'national'] as const;
const SCOPE_ORDER: Record<Document['scope'], number> = { district: 0, division: 1, national: 2 };

/** Every document in the db, first file wins on a duplicate id. */
export async function allDocuments(): Promise<Row[]> {
  const rows: Row[] = [];
  const seen = new Set<string>();
  for (const file of DOC_FILES) {
    const page = await db.doc<DocumentPage>(file);
    page?.items.forEach((doc, index) => {
      if (seen.has(doc.id)) return;
      seen.add(doc.id);
      rows.push({ doc, file, index });
    });
  }
  return rows;
}

const DISTRICT_ID = /^[0-9]{2}$/;

/** `/mock-media/docs/<id>.pdf?sig=mock&exp=<unix s>` and its expiry, 5 minutes out. */
export function signedDocUrl(id: string, now = Date.now()): { url: string; expires_at: string } {
  const exp = now + 5 * 60_000;
  return {
    url: `/mock-media/docs/${encodeURIComponent(id)}.pdf?sig=mock&exp=${Math.floor(exp / 1000)}`,
    expires_at: new Date(exp).toISOString(),
  };
}

export const documentHandlers = [
  route(
    'get',
    '/documents',
    { query: ['district_id', 'scope', 'year', 'limit', 'cursor'] },
    async (ctx) => {
      const districtId = queryOne(ctx, 'district_id');
      if (districtId !== null && !DISTRICT_ID.test(districtId)) {
        throw new MockProblem(400, 'bad_request', {
          detail: 'district_id must be a 2-digit BBS code.',
        });
      }
      const scopes = ctx.query.getAll('scope');
      if (scopes.length > 3 || scopes.some((s) => !(SCOPES as readonly string[]).includes(s))) {
        throw new MockProblem(400, 'bad_request', {
          detail: 'scope is district, division or national.',
        });
      }
      const year = queryInt(ctx, 'year', 1972, 2100);

      const division =
        districtId !== null
          ? ((await db.doc<Schema<'DistrictCore'>>(FILES.core(districtId)))?.division_id ?? null)
          : null;
      const persona = ctx.persona;
      const restricted =
        persona !== null && personaCan(persona, 'doc.download', { tier: 'restricted' });

      const rows = (await allDocuments())
        .filter(({ doc }) => restricted || doc.access !== 'restricted')
        .filter(({ doc }) => scopes.length === 0 || scopes.includes(doc.scope))
        .filter(({ doc }) => year === null || doc.year === year)
        .filter(({ doc }) => {
          if (districtId === null) return true;
          if (doc.scope === 'district') return doc.district_id === districtId;
          if (doc.scope === 'division') return division !== null && doc.division_id === division;
          return true;
        })
        .map((row, order) => ({ row, order }))
        .sort(
          (a, b) =>
            b.row.doc.year - a.row.doc.year ||
            SCOPE_ORDER[a.row.doc.scope] - SCOPE_ORDER[b.row.doc.scope] ||
            a.order - b.order,
        )
        .map(({ row }) => row);

      const { page, picked } = paginateQuery(ctx, rows, (r) => r.doc.id);
      const body: DocumentPage = { ...page, items: page.items.map((r) => r.doc) };
      const picks = picked.map((i) => rows[i]).filter((r): r is Row => r !== undefined);
      return json(ctx, body, { pending: pickedPending(picks) });
    },
  ),

  route('get', '/documents/:document_id/download', { auth: 'doc.download' }, async (ctx) => {
    const id = ctx.params.document_id ?? '';
    const row = (await allDocuments()).find((r) => r.doc.id === id);
    if (!row) throw new MockProblem(404, 'not_found');
    requireCan(ctx, 'doc.download', { tier: row.doc.access });
    // Never cached by the client or the service worker (the URL is short-lived).
    return json(ctx, signedDocUrl(id) satisfies Schema<'DocumentDownload'>, {
      etag: false,
      headers: { 'Cache-Control': 'no-store' },
    });
  }),
];

/**
 * The files behind document URLs. No Authorization (media URLs load in a plain <a download>,
 * ARCHITECTURE §3); unknown ids are a plain 404.
 */
export const mediaHandlers = [
  http.get('*/mock-media/docs/:file', async ({ params }) => {
    const file = typeof params.file === 'string' ? params.file : '';
    const id = file.endsWith('.pdf') ? decodeURIComponent(file.slice(0, -4)) : '';
    const known = id !== '' && (await allDocuments()).some((r) => r.doc.id === id);
    if (!known) {
      return new Response('Not found', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    const pdf = placeholderPdf(id);
    return new Response(pdf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(pdf.byteLength),
        'Content-Disposition': `attachment; filename="${id}.pdf"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300',
      },
    });
  }),
];
