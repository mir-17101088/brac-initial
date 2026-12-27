import { describe, expect, it } from 'vitest';
import { CAPABILITIES, CAPABILITY_SCOPE } from '../api/index.ts';
import { can, districtsFor, NO_GRANTS, parseGrants } from './capabilities.ts';
import { routeAccess } from './guards.ts';

// api/examples/me.yaml personas, as GET /me would send them.
const STAFF = [
  'content.read',
  'doc.download:public',
  'doc.download:staff',
  'footprint.manage_own',
  'submission.create',
  'submission.read_own',
  'learning.create',
];
const RAJBARI_EDITOR = [...STAFF, 'review.read:82', 'review.decide:82', 'content.edit:82'];
const MODERATOR = [...STAFF, 'review.read:*', 'review.decide:*'];

describe('parseGrants: the capabilities.yaml grammar', () => {
  it('scope none: the bare action only', () => {
    const g = parseGrants(['content.read', 'audit.read:82', 'role.manage:', 'home.curate:*']);
    expect(can(g, 'content.read')).toBe(true);
    expect(can(g, 'audit.read')).toBe(false);
    expect(can(g, 'role.manage')).toBe(false);
    expect(can(g, 'home.curate')).toBe(false);
  });

  it('scope district: a 2-digit id or "*"; no qualifier grants nothing', () => {
    const g = parseGrants([
      'review.read',
      'review.read:',
      'review.read:8',
      'review.read:082',
      'review.read:ab',
      'review.read:82 ',
      'review.decide:82',
      'review.decide:01',
    ]);
    expect(can(g, 'review.read')).toBe(false);
    expect(can(g, 'review.decide', { districtId: '82' })).toBe(true);
    expect(can(g, 'review.decide', { districtId: '01' })).toBe(true);
    expect(can(g, 'review.decide', { districtId: '26' })).toBe(false);
  });

  it('scope tier: public, staff or restricted only', () => {
    const g = parseGrants(['doc.download', 'doc.download:secret', 'doc.download:staff']);
    expect(can(g, 'doc.download', { tier: 'staff' })).toBe(true);
    expect(can(g, 'doc.download', { tier: 'public' })).toBe(false);
    expect(can(g, 'doc.download', { tier: 'restricted' })).toBe(false);
    expect(can(g, 'doc.download', { tier: 'secret' })).toBe(false);
  });

  it('ignores unknown actions, non-strings and look-alikes (forward compatible)', () => {
    const g = parseGrants([
      'content.publish',
      'future.thing:82',
      42,
      null,
      { action: 'content.read' },
      'CONTENT.READ',
      ' content.read',
      '__proto__',
      'constructor',
    ]);
    expect(g.size).toBe(0);
  });

  it('null, undefined and [] are no grants', () => {
    expect(parseGrants(null).size).toBe(0);
    expect(parseGrants(undefined).size).toBe(0);
    expect(parseGrants([]).size).toBe(0);
    expect(NO_GRANTS.size).toBe(0);
  });

  it('duplicates collapse', () => {
    const g = parseGrants(['review.read:82', 'review.read:82', 'review.read:01']);
    expect(districtsFor(g, 'review.read')).toEqual(['01', '82']);
  });

  it('every generated capability has a scope', () => {
    for (const c of CAPABILITIES)
      expect(['none', 'district', 'tier']).toContain(CAPABILITY_SCOPE[c]);
  });
});

describe('can', () => {
  const staff = parseGrants(STAFF);
  const editor = parseGrants(RAJBARI_EDITOR);
  const moderator = parseGrants(MODERATOR);

  it('no grants: nothing', () => {
    for (const c of CAPABILITIES) expect(can(NO_GRANTS, c)).toBe(false);
  });

  it('staff: reading, contributing, public and staff documents; no review', () => {
    expect(can(staff, 'content.read')).toBe(true);
    expect(can(staff, 'submission.create')).toBe(true);
    expect(can(staff, 'doc.download', { tier: 'public' })).toBe(true);
    expect(can(staff, 'doc.download', { tier: 'staff' })).toBe(true);
    expect(can(staff, 'doc.download', { tier: 'restricted' })).toBe(false);
    expect(can(staff, 'review.read')).toBe(false);
    expect(can(staff, 'review.read', { districtId: '82' })).toBe(false);
  });

  it('a district editor: their district only; "any district" asks for menu entries', () => {
    expect(can(editor, 'review.decide', { districtId: '82' })).toBe(true);
    expect(can(editor, 'review.decide', { districtId: '26' })).toBe(false);
    expect(can(editor, 'review.decide')).toBe(true);
    expect(can(editor, 'content.edit', { districtId: '82' })).toBe(true);
    expect(can(editor, 'role.manage')).toBe(false);
  });

  it('a moderator: every district', () => {
    expect(can(moderator, 'review.decide', { districtId: '82' })).toBe(true);
    expect(can(moderator, 'review.decide', { districtId: '26' })).toBe(true);
    expect(can(moderator, 'content.edit', { districtId: '82' })).toBe(false);
  });

  it('a tier-scoped action without a tier asks "any tier"', () => {
    expect(can(staff, 'doc.download')).toBe(true);
  });

  it('a scope argument for an unscoped action is ignored', () => {
    expect(can(staff, 'content.read', { districtId: '26', tier: 'restricted' })).toBe(true);
  });
});

describe('districtsFor', () => {
  it('"*", a sorted list, or []', () => {
    expect(districtsFor(parseGrants(MODERATOR), 'review.read')).toBe('*');
    expect(districtsFor(parseGrants(['review.read:82', 'review.read:*']), 'review.read')).toBe('*');
    expect(
      districtsFor(
        parseGrants(['review.read:82', 'review.read:26', 'review.read:01']),
        'review.read',
      ),
    ).toEqual(['01', '26', '82']);
    expect(districtsFor(parseGrants(STAFF), 'review.read')).toEqual([]);
  });
});

describe('routeAccess', () => {
  const editor = parseGrants(RAJBARI_EDITOR);
  const slugs: Record<string, string> = { rajbari: '82', dhaka: '26' };
  const resolve = (v: string) => slugs[v] ?? null;

  it('routes without a requirement are open', () => {
    expect(routeAccess(undefined, NO_GRANTS)).toBe('ok');
    expect(routeAccess({}, NO_GRANTS)).toBe('ok');
  });

  it('an unscoped requirement', () => {
    expect(routeAccess({ requires: 'content.read' }, editor)).toBe('ok');
    expect(routeAccess({ requires: 'audit.read' }, editor)).toBe('forbidden');
  });

  it('a district-scoped route resolves its param', () => {
    const handle = { requires: 'review.read', scopeParam: 'slug' } as const;
    expect(routeAccess(handle, editor, { slug: 'rajbari' }, resolve)).toBe('ok');
    expect(routeAccess(handle, editor, { slug: 'dhaka' }, resolve)).toBe('forbidden');
    expect(routeAccess(handle, parseGrants(MODERATOR), { slug: 'dhaka' }, resolve)).toBe('ok');
  });

  it('the default resolver takes the param as the district id', () => {
    const handle = { requires: 'review.read', scopeParam: 'districtId' } as const;
    expect(routeAccess(handle, editor, { districtId: '82' })).toBe('ok');
    expect(routeAccess(handle, editor, { districtId: '26' })).toBe('forbidden');
  });

  it('an unknown slug or a missing param falls back to "any district" (the 404 handles it)', () => {
    const handle = { requires: 'review.read', scopeParam: 'slug' } as const;
    expect(routeAccess(handle, editor, { slug: 'atlantis' }, resolve)).toBe('ok');
    expect(routeAccess(handle, editor, {}, resolve)).toBe('ok');
    expect(routeAccess(handle, parseGrants(STAFF), { slug: 'atlantis' }, resolve)).toBe(
      'forbidden',
    );
  });
});
