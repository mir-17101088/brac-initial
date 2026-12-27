// @vitest-environment node
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAdminMaster } from '../admin-master/build.ts';
import { SOURCES } from '../lib/paths.ts';
import { loadUpazilas } from '../lib/upazilas.ts';
import { qualityFacts, toPipelineOffices } from './build.ts';
import { assignIds, joinOffices, loadPlacemarks, normaliseCode } from './offices.ts';
import { parseProgrammes } from './programmes.ts';

describe('parseProgrammes', () => {
  it('maps every spelling to codes in a fixed order, without repeats', () => {
    expect(parseProgrammes('Dabi Progoti BCUP')).toEqual(['dabi', 'progoti', 'bcup']);
    expect(parseProgrammes('Progoti Dabi')).toEqual(['dabi', 'progoti']);
    expect(parseProgrammes('Dabi Dabi CSP')).toEqual(['dabi', 'dabi_csp']);
    expect(parseProgrammes('NCDP Dabi Progoti BCUP IDP')).toEqual([
      'dabi',
      'progoti',
      'bcup',
      'ncdp',
      'idp',
    ]);
    expect(parseProgrammes('Dabi Progoti CSP')).toEqual(['dabi', 'progoti_csp']);
  });
  it('stops on a token it does not know', () => {
    expect(() => parseProgrammes('Dabi Ultra')).toThrow(/Unknown programme token/);
  });
});

describe('normaliseCode', () => {
  it('turns the KML floats into integer strings', () => {
    expect(normaliseCode('463.0')).toBe('463');
    expect(normaliseCode('99')).toBe('99');
    expect(() => normaliseCode('46a')).toThrow();
  });
});

const haveSources = existsSync(SOURCES.kml) && existsSync(SOURCES.upazilas);

describe.skipIf(!haveSources)('KML import on the real sources', () => {
  // skipIf still runs this body while collecting tests; don't read missing files.
  if (!haveSources) return;
  const units = loadUpazilas();
  const joined = joinOffices(loadPlacemarks(), units);
  const master = buildAdminMaster({ offices: joined, units });
  const facts = qualityFacts(joined, master);

  it('reads 3,316 placemarks, 134 of them CSPs, all inside a polygon', () => {
    expect(facts.placemarks).toBe(3316);
    expect(facts.byType).toEqual({ branch: 3182, csp: 134 });
    expect(facts.cspTypes).toEqual({ 'Dabi CSP': 120, 'Progoti CSP': 14 });
    expect(facts.joinNearest).toBe(0);
    expect(facts.upazilasWithOffices).toBe(576);
  });

  it('reproduces the known data-quality findings', () => {
    expect(facts.duplicateCodes.map((d) => d.code).sort()).toEqual(['1656', '530', '9320', '9740']);
    expect(facts.addressMaxRaw).toBe(109);
    expect(facts.banglaNames).toBe(0);
    expect(facts.programmeVariants).toHaveLength(36);
    expect(Object.values(facts.cdata).reduce((s, n) => s + n, 0)).toBeGreaterThan(0);
  });

  it('gives every office a unique id', () => {
    const ids = [...assignIds(joined).values()];
    expect(new Set(ids).size).toBe(3316);
    expect(ids).toContain('csp_1656-2');
  });

  it('puts 35 offices in Rajbari by polygon, with the Faridpur swap', () => {
    const raj = toPipelineOffices(joined).filter((o) => o.district_id === '82');
    expect(raj).toHaveLength(35);
    expect(raj.every((o) => o.division_id === '30' && o.upazila_id.startsWith('3082'))).toBe(true);
    const khalilpur = raj.find((o) => o.code === '5737');
    expect(khalilpur?.source.kml_district).toBe('Faridpur');
    expect(raj.find((o) => o.code === '5853')).toBeUndefined();
  });

  it('keeps the raw programme value and never fills a Bangla name', () => {
    const all = toPipelineOffices(joined);
    expect(all.every((o) => o.name.bn === null && o.source.programs_raw.length > 0)).toBe(true);
  });
});
