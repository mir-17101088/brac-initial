// Query options the shell (F9) and several features share, so they hit one cache entry.
// Plain objects (no TanStack import here): pass them to useQuery / queryClient methods.
//
//   const api = useApiClient();
//   const { data: me } = useQuery(meQuery(api));          // already loaded by the shell
//   const { data: areas } = useQuery(adminAreasQuery(api)); // slugs, names, updated_at
import type { ApiClient, ApiData } from './client.ts';

export type MeData = ApiData<'get', '/me'>;
export type AdminAreasData = ApiData<'get', '/admin-areas'>;

const MIN = 60_000;

export const ME_KEY = ['me'] as const;
export const ADMIN_AREAS_KEY = ['admin-areas'] as const;

/** GET /me: staleTime 15 min (ARCHITECTURE §4/§5); the shell refetches after a 403. */
export function meQuery(api: ApiClient) {
  return {
    queryKey: ME_KEY,
    queryFn: () => api.get('/me'),
    staleTime: 15 * MIN,
  } as const;
}

/** GET /admin-areas: 24 h (static-ish reference data and the per-district content manifest). */
export function adminAreasQuery(api: ApiClient) {
  return {
    queryKey: ADMIN_AREAS_KEY,
    queryFn: () => api.get('/admin-areas'),
    staleTime: 24 * 60 * MIN,
    gcTime: 24 * 60 * MIN,
  } as const;
}
