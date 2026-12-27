// Mapping tables for the KML's coded fields. The raw value is always kept next to the
// normalised one; an unknown token stops the pipeline so a new BRAC value is never dropped.
import { CHOICES } from '../choices.ts';

/**
 * "Programs" tokens → contract ProgrammeCode. Two-word tokens are matched first, so
 * "Dabi Progoti Dabi CSP" → [dabi, progoti, dabi_csp]. The KML has 36 spellings of these
 * 8 tokens (order and repeats differ).
 */
export const PROGRAMME_TOKENS: readonly (readonly [string, string])[] = [
  ['Dabi CSP', 'dabi_csp'],
  ['Progoti CSP', 'progoti_csp'],
  ['Dabi', 'dabi'],
  ['Progoti', 'progoti'],
  ['BCUP', 'bcup'],
  ['SCDP', 'scdp'],
  ['IDP', 'idp'],
  ['NCDP', 'ncdp'],
];

/** Display order for normalised codes (the KML's own order varies: "Progoti Dabi"). */
export const PROGRAMME_ORDER: readonly string[] = [
  'dabi',
  'progoti',
  'bcup',
  'scdp',
  'ncdp',
  'idp',
  'dabi_csp',
  'progoti_csp',
];

function rankOf(code: string): number {
  const i = PROGRAMME_ORDER.indexOf(code);
  return i === -1 ? 99 : i;
}

export function parseProgrammes(raw: string): string[] {
  const codes: string[] = [];
  let rest = raw.trim().replace(/\s+/g, ' ');
  while (rest.length > 0) {
    const hit = PROGRAMME_TOKENS.find(([tok]) => rest === tok || rest.startsWith(tok + ' '));
    if (!hit) throw new Error(`Unknown programme token in "${raw}" at "${rest}"`);
    if (!codes.includes(hit[1])) codes.push(hit[1]);
    rest = rest.slice(hit[0].length).trim();
  }
  return codes.sort((a, b) => rankOf(a) - rankOf(b));
}

/** Location_Category → Office.category (contract enum). */
export const CATEGORY: Readonly<Record<string, 'dabi_progoti' | 'dabi' | 'progoti' | 'csp'>> = {
  'Dabi + Progoti': 'dabi_progoti',
  'Dabi only': 'dabi',
  'Progoti only': 'progoti',
  CSP: 'csp',
};

/** CSP_Type → Office.csp_type. Empty for branches. */
export const CSP_TYPE: Readonly<Record<string, 'dabi' | 'progoti' | null>> = {
  '': null,
  'Dabi CSP': 'dabi',
  'Progoti CSP': 'progoti',
};

/**
 * Glossary labels. The demo CSV spells Dabi both ways (row 5 "দাবী • প্রগতি • BCUP", row 6
 * "দাবি"); labels use CHOICES.dabiBn (Decision 12: দাবি, the Bangla Academy spelling) and
 * BRAC's CSV text keeps its own. Acronyms stay Latin in Bangla text, as the CSV does with
 * BCUP. The CSP labels are composed from those parts (confirm with BRAC). Expansions are null
 * until BRAC supplies them.
 */
export const PROGRAMME_LABELS: Readonly<Record<string, { bn: string; en: string }>> = {
  dabi: { bn: CHOICES.dabiBn, en: 'Dabi' },
  progoti: { bn: 'প্রগতি', en: 'Progoti' },
  bcup: { bn: 'BCUP', en: 'BCUP' },
  scdp: { bn: 'SCDP', en: 'SCDP' },
  ncdp: { bn: 'NCDP', en: 'NCDP' },
  idp: { bn: 'IDP', en: 'IDP' },
  dabi_csp: { bn: `${CHOICES.dabiBn} CSP`, en: 'Dabi CSP' },
  progoti_csp: { bn: 'প্রগতি CSP', en: 'Progoti CSP' },
};
