// The mock API's personas: who `Authorization: Bearer mock.<persona>` is, and what GET /me
// returns for them. The ids and the token format mirror src/auth/adapters/personas.ts (F5;
// mocks/ may not import src/auth, so tests/mock-api/personas.test.ts keeps the two in step).
// Users are fictional (example.org). Staff, district editor and moderator are the
// api/examples/me.yaml values; admin follows the proposed role mapping in
// api/capabilities.yaml (every capability, restricted documents included). "no-access" is a
// valid SSO account with no directory access: GET /me answers 403 account_not_permitted.
import type { Schema } from '../../src/api/types.ts';

export const PERSONA_IDS = ['staff', 'district-editor', 'moderator', 'admin', 'no-access'] as const;
export type PersonaId = (typeof PERSONA_IDS)[number];

/** `mock.<persona id>`, as the mock auth adapter sends it. */
export const MOCK_TOKEN_PREFIX = 'mock.';

export interface Persona {
  id: PersonaId;
  /** False for no-access: every request other than sign-in gets a 403. */
  access: boolean;
  user: Schema<'User'>;
  capabilities: string[];
  /** Preferences of a fresh account; PATCH /me/prefs changes the db copy until reset. */
  prefs: Schema<'Prefs'>;
}

const STAFF_CAPS = [
  'content.read',
  'doc.download:public',
  'doc.download:staff',
  'footprint.manage_own',
  'submission.create',
  'submission.read_own',
  'learning.create',
];

const DEFAULT_PREFS: Schema<'Prefs'> = {
  lang: 'bn',
  theme: 'system',
  data_saver: false,
  footprint_visibility: 'private',
  email_notifications: true,
};

export const PERSONAS: Readonly<Record<PersonaId, Persona>> = {
  staff: {
    id: 'staff',
    access: true,
    user: {
      id: 'usr_staff_demo',
      name: 'নমুনা কর্মী',
      pin: '100245',
      designation: 'শাখা ব্যবস্থাপক',
      programme: 'মাইক্রোফাইন্যান্স',
      email: 'sample.staff@example.org',
      posting_district_id: '82',
    },
    capabilities: STAFF_CAPS,
    prefs: DEFAULT_PREFS,
  },
  'district-editor': {
    id: 'district-editor',
    access: true,
    user: {
      id: 'usr_editor_demo',
      name: 'নমুনা জেলা সম্পাদক',
      pin: '100311',
      designation: 'জেলা সমন্বয়ক',
      programme: null,
      email: 'sample.editor@example.org',
      posting_district_id: '82',
    },
    capabilities: [...STAFF_CAPS, 'review.read:82', 'review.decide:82', 'content.edit:82'],
    prefs: {
      ...DEFAULT_PREFS,
      theme: 'dark',
      data_saver: true,
      footprint_visibility: 'supervisor',
    },
  },
  moderator: {
    id: 'moderator',
    access: true,
    user: {
      id: 'usr_moderator_demo',
      name: 'Sample Moderator',
      pin: '100402',
      designation: 'Content lead',
      programme: 'Communications',
      email: 'sample.moderator@example.org',
      posting_district_id: null,
    },
    capabilities: [
      ...STAFF_CAPS,
      'review.read:*',
      'review.decide:*',
      'content.edit:*',
      'home.curate',
      'award.manage',
      'audit.read',
    ],
    prefs: { ...DEFAULT_PREFS, lang: 'en', theme: 'light', email_notifications: false },
  },
  admin: {
    id: 'admin',
    access: true,
    user: {
      id: 'usr_admin_demo',
      name: 'Sample Admin',
      pin: '100501',
      designation: 'Directory administrator',
      programme: null,
      email: 'sample.admin@example.org',
      posting_district_id: null,
    },
    capabilities: [
      ...STAFF_CAPS,
      'doc.download:restricted',
      'review.read:*',
      'review.decide:*',
      'content.edit:*',
      'home.curate',
      'award.manage',
      'role.manage',
      'audit.read',
    ],
    prefs: { ...DEFAULT_PREFS, lang: 'en' },
  },
  'no-access': {
    id: 'no-access',
    access: false,
    user: {
      id: 'usr_noaccess_demo',
      name: 'নমুনা অতিথি',
      pin: '100999',
      designation: null,
      programme: null,
      email: 'sample.guest@example.org',
      posting_district_id: null,
    },
    capabilities: [],
    prefs: DEFAULT_PREFS,
  },
};

export function isPersonaId(v: unknown): v is PersonaId {
  return typeof v === 'string' && (PERSONA_IDS as readonly string[]).includes(v);
}

/** `Bearer mock.<persona>` → the persona, or null (no header, another scheme, unknown id). */
export function personaFromAuthorization(header: string | null | undefined): PersonaId | null {
  const m = /^Bearer\s+(\S+)$/i.exec(header?.trim() ?? '');
  const token = m?.[1];
  if (!token?.startsWith(MOCK_TOKEN_PREFIX)) return null;
  const id = token.slice(MOCK_TOKEN_PREFIX.length);
  return isPersonaId(id) ? id : null;
}

/** `Bearer mock.<persona>`, for tests and curl. */
export function authorizationFor(id: PersonaId): string {
  return `Bearer ${MOCK_TOKEN_PREFIX}${id}`;
}
