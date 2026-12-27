// GET /admin-areas and GET /home (api/paths/areas.yaml): fixtures as they are.
import { FILES } from '../db/index.ts';
import { fixture, route } from './kit.ts';

export const areasHandlers = [
  route('get', '/admin-areas', {}, (ctx) => fixture(ctx, FILES.adminAreas)),
  route('get', '/home', {}, (ctx) => fixture(ctx, FILES.home)),
];
