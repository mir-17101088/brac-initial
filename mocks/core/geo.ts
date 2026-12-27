// Map geometry and the search index (api/paths/geo.yaml, CR-2): pipeline files as they are.
// District maps are the pipeline output for all 64 districts (data-pipeline/geo).
import { FILES } from '../db/index.ts';
import { districtParam, fixture, MockProblem, queryOne, route } from './kit.ts';

export const geoHandlers = [
  route('get', '/geo/national', {}, (ctx) => fixture(ctx, FILES.geoNational)),

  route('get', '/geo/districts/:district_id', {}, (ctx) =>
    fixture(ctx, FILES.geoDistrict(districtParam(ctx.params.district_id))),
  ),

  route('get', '/geo/districts/:district_id/upazilas', {}, (ctx) =>
    fixture(ctx, FILES.geoUpazilas(districtParam(ctx.params.district_id))),
  ),

  // `v` is a cache key only (AdminAreas.updated_at): checked, then ignored.
  route('get', '/search-index', { query: ['v'] }, (ctx) => {
    const v = queryOne(ctx, 'v');
    if (v !== null && (v.length < 1 || v.length > 64)) {
      throw new MockProblem(400, 'bad_request', { detail: 'v must be 1–64 characters.' });
    }
    return fixture(ctx, FILES.searchIndex);
  }),
];
