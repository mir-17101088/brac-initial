// Every in-app URL in one place. The route table and the feature routes.ts files use the patterns;
// links anywhere use the builders, so a feature can link to another without importing it.
// Search text, drafts and other personal data never go in a URL.

/** Route patterns (React Router syntax, `?` = optional segment). */
export const PATHS = {
  home: '/',
  /** `show` is a service type, a landscape or `near`; `d` with a slug as `id` opens on a district. */
  map: '/map/:show?/:id?',
  play: '/play',
  today: '/play/today',
  dash: '/play/dash',
  far: '/play/far',
  week: '/play/week',
  /** A place is a district slug, or `o-<id>` for a service point. */
  route: '/route/:from?/:to?/:mode?',
  district: '/d/:slug/:group?',
  offices: '/d/:slug/offices',
  office: '/o/:id',
  find: '/find',
  me: '/me',
  contribute: '/contribute/:slug?',
  signin: '/signin',
  authCallback: '/auth/callback',
} as const;

const enc = encodeURIComponent;
const join = (...parts: (string | undefined)[]) =>
  parts
    .filter((p): p is string => !!p)
    .map((p) => `/${enc(p)}`)
    .join('');

/** Link builders. Slugs are the admin-areas slugs (`rajbari`); ids are contract ids. */
export const href = {
  home: () => '/',
  map: (show?: string, id?: string) => `/map${join(show, id)}`,
  play: () => '/play',
  today: () => '/play/today',
  dash: () => '/play/dash',
  far: () => '/play/far',
  week: () => '/play/week',
  route: (from?: string, to?: string, mode?: string) => `/route${join(from, to, mode)}`,
  district: (slug: string, group?: string) => `/d${join(slug, group)}`,
  offices: (slug: string) => `/d/${enc(slug)}/offices`,
  office: (id: string) => `/o/${enc(id)}`,
  find: () => '/find',
  me: () => '/me',
  contribute: (slug?: string) => `/contribute${join(slug)}`,
  signin: () => '/signin',
} as const;
