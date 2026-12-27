// Pure parts of the request kit: X-Demo-Pending for list pages, grants, ETag hashing and the
// placeholder PDF.
import { describe, expect, it } from 'vitest';
import { demoPendingValue } from '../demo-pending.ts';
import { PERSONAS } from '../db/index.ts';
import { fnv1a, pagePending, personaCan, pickedPending } from './kit.ts';
import { placeholderPdf } from './pdf.ts';

describe('pagePending', () => {
  const file = 'awards/district-82.json';

  it('keeps the items on the page, renumbered to their place on it', () => {
    expect(demoPendingValue(file)).toBe('photo:/items/0/photo, derived:/items/0/posting');
    expect(pagePending(file, [0])).toBe('photo:/items/0/photo, derived:/items/0/posting');
    expect(pagePending(file, [3, 0])).toBe('photo:/items/1/photo, derived:/items/1/posting');
    expect(pagePending(file, [1, 2])).toBeNull();
    expect(pagePending('no/such.json', [0])).toBeNull();
  });

  it('merges items from several files', () => {
    expect(
      pickedPending([
        { file: 'districts/82.json', index: 0 },
        { file, index: 0 },
      ]),
    ).toBe('photo:/items/1/photo, derived:/items/1/posting');
  });
});

describe('personaCan', () => {
  it('follows the capability grammar', () => {
    const editor = PERSONAS['district-editor'];
    expect(personaCan(editor, 'content.read')).toBe(true);
    expect(personaCan(editor, 'review.decide', { districtId: '82' })).toBe(true);
    expect(personaCan(editor, 'review.decide', { districtId: '26' })).toBe(false);
    expect(personaCan(editor, 'review.decide')).toBe(true);
    expect(personaCan(PERSONAS.moderator, 'review.decide', { districtId: '26' })).toBe(true);
    expect(personaCan(PERSONAS.staff, 'doc.download', { tier: 'staff' })).toBe(true);
    expect(personaCan(PERSONAS.staff, 'doc.download', { tier: 'restricted' })).toBe(false);
    expect(personaCan(PERSONAS.admin, 'doc.download', { tier: 'restricted' })).toBe(true);
    expect(personaCan(PERSONAS['no-access'], 'content.read')).toBe(false);
  });
});

describe('helpers', () => {
  it('fnv1a is stable 8-digit hex', () => {
    expect(fnv1a('')).toBe('811c9dc5');
    expect(fnv1a('a')).toBe('e40c292c');
    expect(fnv1a('রাজবাড়ী')).toMatch(/^[0-9a-f]{8}$/);
  });

  it('the placeholder PDF has a correct cross-reference table', () => {
    const bytes = placeholderPdf('doc_82_2024_district');
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    const startxref = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)?.[1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(5);
    offsets.forEach((o, i) => expect(text.slice(o, o + 7)).toBe(`${i + 1} 0 obj`));
    expect(text).toContain('(Document: doc_82_2024_district) Tj');
  });
});
