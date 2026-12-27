// Mock personas (ARCHITECTURE §4 mock adapter). The F7 MSW handlers map the bearer token
// `mock.<persona id>` to a GET /me body; the capability sets follow api/examples/me.yaml and
// the proposed role mapping in api/capabilities.yaml. "no-access" gets 403
// account_not_permitted from /me.
//
// Kept as plain data with no imports so mocks/ can mirror it without crossing the src/auth
// boundary (mocks may import only api and lib).

export const MOCK_TOKEN_PREFIX = 'mock.';

export const PERSONAS = [
  { id: 'staff', bn: 'কর্মী', en: 'Staff' },
  { id: 'district-editor', bn: 'জেলা সম্পাদক (রাজবাড়ী)', en: 'District editor (Rajbari)' },
  { id: 'moderator', bn: 'মডারেটর', en: 'Moderator' },
  { id: 'admin', bn: 'অ্যাডমিন', en: 'Admin' },
  { id: 'no-access', bn: 'অনুমতি নেই', en: 'No access' },
] as const;

export type PersonaId = (typeof PERSONAS)[number]['id'];

export function isPersonaId(v: unknown): v is PersonaId {
  return PERSONAS.some((p) => p.id === v);
}

export function mockToken(id: PersonaId): string {
  return MOCK_TOKEN_PREFIX + id;
}

/** The persona a mock bearer token names, or null. For MSW handlers and tests. */
export function personaFromToken(token: string | null | undefined): PersonaId | null {
  if (!token?.startsWith(MOCK_TOKEN_PREFIX)) return null;
  const id = token.slice(MOCK_TOKEN_PREFIX.length);
  return isPersonaId(id) ? id : null;
}
