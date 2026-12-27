// KML placemarks → normalised office records, joined to upazila polygons by location.
// District and upazila come from the polygon the point falls in (D5 c, AR-15), never from
// the KML's own District/Upazila text, whose spellings differ from upazila.json.
import { distanceToPolygons, inBBox, pointInPolygons, type Position } from '../lib/geo.ts';
import { parseKml, type KmlPlacemark } from '../lib/kml.ts';
import { readText } from '../lib/io.ts';
import { SOURCES } from '../lib/paths.ts';
import { cpLength, nfc, squash } from '../lib/text.ts';
import type { UpazilaUnit } from '../lib/upazilas.ts';
import { CATEGORY, CSP_TYPE, parseProgrammes } from './programmes.ts';

export type OfficeCategory = 'dabi_progoti' | 'dabi' | 'progoti' | 'csp';

export interface JoinedOffice {
  /** Position in the KML (0-based). */
  kmlIndex: number;
  code: string;
  type: 'branch' | 'csp';
  category: OfficeCategory;
  cspType: 'dabi' | 'progoti' | null;
  nameEn: string;
  programmes: string[];
  /** Address as one line, NFC (newlines in the KML become spaces). */
  addressBn: string;
  /** True when the address may be cut by the source (≥ TRUNCATION_MIN code points as supplied). */
  addressTruncated: boolean;
  unionEn: string | null;
  lon: number;
  lat: number;
  /** From the spatial join. */
  upazilaId: string;
  districtId: string;
  divisionId: string;
  join: 'inside' | 'nearest';
  /** Metres to the polygon for a "nearest" join; 0 when inside. */
  joinDistanceM: number;
  /** The KML's own values, kept verbatim for the report and for BRAC. */
  raw: {
    folder: string;
    name: string;
    branchCode: string;
    locationCategory: string;
    cspType: string;
    programs: string;
    address: string;
    union: string;
    upazila: string;
    district: string;
    division: string;
    latitude: string;
    longitude: string;
    pinColorName: string;
    pinColorHex: string;
    styleUrl: string | null;
    cdataFields: string[];
  };
}

/**
 * The KML address field is cut by the export at about 93–100 code points (longest 109).
 * Anything 90 or longer is treated as possibly cut.
 */
export const TRUNCATION_MIN = 90;

function field(pm: KmlPlacemark, key: string): string {
  return pm.data[key] ?? '';
}

export function normaliseCode(raw: string): string {
  const t = raw.trim();
  const m = /^([0-9]+)(?:\.0+)?$/.exec(t);
  if (!m) throw new Error(`Unexpected Branch_Code "${raw}"`);
  return String(Number(m[1]));
}

export interface SpatialIndex {
  find(p: Position): { unit: UpazilaUnit; join: 'inside' | 'nearest'; distance: number };
}

export function spatialIndex(units: UpazilaUnit[]): SpatialIndex {
  return {
    find(p) {
      const hits = units.filter((u) => inBBox(p, u.bbox) && pointInPolygons(p, u.polys));
      if (hits.length >= 1) return { unit: hits[0] as UpazilaUnit, join: 'inside', distance: 0 };
      let best: UpazilaUnit | undefined;
      let bestD = Infinity;
      for (const u of units) {
        const d = distanceToPolygons(p, u.polys);
        if (d < bestD) {
          bestD = d;
          best = u;
        }
      }
      if (!best) throw new Error('no upazila polygons');
      return { unit: best, join: 'nearest', distance: bestD };
    },
  };
}

export function toOffice(pm: KmlPlacemark, index: SpatialIndex): JoinedOffice {
  if (!pm.point) throw new Error(`Placemark ${pm.index} "${pm.name}" has no point`);
  const [lon, lat] = pm.point;
  const loc = field(pm, 'Location_Category');
  const category = CATEGORY[loc];
  if (!category) throw new Error(`Unknown Location_Category "${loc}" (placemark ${pm.index})`);
  const cspRaw = field(pm, 'CSP_Type').trim();
  const cspType = CSP_TYPE[cspRaw];
  if (cspType === undefined)
    throw new Error(`Unknown CSP_Type "${cspRaw}" (placemark ${pm.index})`);
  const addressRaw = field(pm, 'Address');
  const addressBn = nfc(squash(addressRaw));
  const unionRaw = squash(field(pm, 'Union'));
  const hit = index.find([lon, lat]);
  return {
    kmlIndex: pm.index,
    code: normaliseCode(field(pm, 'Branch_Code')),
    type: category === 'csp' ? 'csp' : 'branch',
    category,
    cspType,
    nameEn: squash(pm.name),
    programmes: parseProgrammes(field(pm, 'Programs')),
    addressBn,
    addressTruncated: cpLength(squash(addressRaw)) >= TRUNCATION_MIN,
    unionEn: unionRaw === '' ? null : unionRaw,
    lon,
    lat,
    upazilaId: hit.unit.id,
    districtId: hit.unit.districtId,
    divisionId: hit.unit.divisionId,
    join: hit.join,
    joinDistanceM: Math.round(hit.distance),
    raw: {
      folder: pm.folder,
      name: pm.name,
      branchCode: field(pm, 'Branch_Code'),
      locationCategory: loc,
      cspType: cspRaw,
      programs: field(pm, 'Programs'),
      address: addressRaw,
      union: field(pm, 'Union'),
      upazila: field(pm, 'Upazila'),
      district: field(pm, 'District'),
      division: field(pm, 'Division'),
      latitude: field(pm, 'Latitude'),
      longitude: field(pm, 'Longitude'),
      pinColorName: field(pm, 'Pin_Color_Name'),
      pinColorHex: field(pm, 'Pin_Color_Hex'),
      styleUrl: pm.styleUrl,
      cdataFields: pm.cdataFields,
    },
  };
}

export function loadPlacemarks(file: string = SOURCES.kml): KmlPlacemark[] {
  return parseKml(readText(file));
}

export function joinOffices(placemarks: KmlPlacemark[], units: UpazilaUnit[]): JoinedOffice[] {
  const index = spatialIndex(units);
  return placemarks.map((pm) => toOffice(pm, index));
}

/**
 * Surrogate office id (AR-18): `ofc_{district}{code}` for branches, `csp_…` for CSPs; the
 * KML has no id of its own. A code that repeats within a type gets `-2`, `-3` in KML
 * order, and the report lists those for BRAC.
 */
export function assignIds(offices: JoinedOffice[]): Map<JoinedOffice, string> {
  const ids = new Map<JoinedOffice, string>();
  const seen = new Map<string, number>();
  for (const o of [...offices].sort((a, b) => a.kmlIndex - b.kmlIndex)) {
    const base = `${o.type === 'csp' ? 'csp' : 'ofc'}_${o.code.padStart(4, '0')}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    ids.set(o, n === 1 ? base : `${base}-${n}`);
  }
  return ids;
}
