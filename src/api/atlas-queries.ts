// Query options for every atlas endpoint, so that pages share one cache entry per question.
// The matching contract is api/paths/atlas.yaml; types are generated (src/api/types.ts, Schema<'…'>).
import type { ApiClient } from './client.ts';
import { readNetwork, type TravelFile } from '../lib/travel/index.ts';
import { getMapFile } from './static.ts';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const path = (district_id: string) => ({ params: { path: { district_id } } });

export const atlasQueries = {
  atlas: (api: ApiClient) => ({
    queryKey: ['atlas'],
    queryFn: () => api.get('/atlas'),
    staleTime: DAY,
    gcTime: DAY,
  }),
  points: (api: ApiClient) => ({
    queryKey: ['points'],
    queryFn: () => api.get('/service-points/map'),
    staleTime: DAY,
    gcTime: DAY,
  }),
  guide: (api: ApiClient, id: string) => ({
    queryKey: ['guide', id],
    queryFn: () => api.get('/districts/{district_id}/guide', path(id)),
    staleTime: 10 * MIN,
  }),
  shape: (api: ApiClient, id: string) => ({
    queryKey: ['shape', id],
    queryFn: () => api.get('/geo/districts/{district_id}', path(id)),
    staleTime: DAY,
  }),
  districtPoints: (api: ApiClient, id: string) => ({
    queryKey: ['points', id],
    queryFn: () => api.get('/districts/{district_id}/service-points', path(id)),
    staleTime: 10 * MIN,
  }),
  point: (api: ApiClient, id: string) => ({
    queryKey: ['point', id],
    queryFn: () =>
      api.get('/service-points/{service_point_id}', { params: { path: { service_point_id: id } } }),
    staleTime: 10 * MIN,
  }),
  search: (api: ApiClient, q: string) => ({
    queryKey: ['search', q],
    queryFn: () => api.get('/service-points/search', { params: { query: { q } } }),
    staleTime: 10 * MIN,
  }),
  today: (api: ApiClient) => ({
    queryKey: ['game', 'today'],
    queryFn: () => api.get('/game/today'),
    staleTime: MIN,
  }),
  board: (api: ApiClient) => ({
    queryKey: ['game', 'board'],
    queryFn: () => api.get('/game/board'),
    staleTime: MIN,
  }),
  footprint: (api: ApiClient) => ({
    queryKey: ['footprint'],
    queryFn: () => api.get('/me/footprint'),
    staleTime: 5 * MIN,
  }),
  corrections: (api: ApiClient) => ({
    queryKey: ['corrections'],
    queryFn: () => api.get('/me/corrections'),
    staleTime: MIN,
  }),
  /** Roads, railways and launch routes, unpacked once and shared by the map and the planner. */
  network: () => ({
    queryKey: ['map-file', 'travel'],
    queryFn: () => getMapFile<TravelFile>('travel').then(readNetwork),
    staleTime: Infinity,
    gcTime: DAY,
  }),
  mapFile: <T>(name: 'water' | 'base') => ({
    queryKey: ['map-file', name],
    queryFn: () => getMapFile<T>(name),
    staleTime: Infinity,
    gcTime: DAY,
  }),
};
