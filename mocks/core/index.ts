// The core handlers (F7) and the catch-all. Feature handlers (mocks/handlers/<feature>.ts)
// sit between them; mocks/handlers.ts puts everything in order.
import { http } from 'msw';
import { uuidv4 } from '../../src/api/uuid.ts';
import { areasHandlers } from './areas.ts';
import { controlHandlers } from './control.ts';
import { districtHandlers } from './districts.ts';
import { documentHandlers, mediaHandlers } from './documents.ts';
import { geoHandlers } from './geo.ts';
import { API_PATTERN, API_PREFIX, problem } from './kit.ts';
import { meHandlers } from './me.ts';

export { controlHandlers, resetMockState } from './control.ts';

export const coreHandlers = [
  ...meHandlers,
  ...areasHandlers,
  ...districtHandlers,
  ...geoHandlers,
  ...documentHandlers,
  ...mediaHandlers,
];

const warned = new Set<string>();

/**
 * Any /api/v1 request no handler answered: a Problem 404 that says so, and one console
 * warning per method and path, so a missing feature handler is obvious in the demo and in
 * tests (never a silent pass-through to a server that doesn't exist).
 */
export const catchAllHandlers = [
  http.all(`${API_PATTERN}/*`, ({ request }) => {
    const url = new URL(request.url);
    const path = url.pathname.slice(url.pathname.indexOf(API_PREFIX) + API_PREFIX.length);
    const what = `${request.method} ${path}`;
    if (!warned.has(what)) {
      warned.add(what);
      console.warn(`[mock api] no mock handler yet: ${what}`);
    }
    const sent = request.headers.get('X-Request-Id');
    return problem(
      sent && /^[A-Za-z0-9._:-]{1,64}$/.test(sent) ? sent : uuidv4(),
      404,
      'not_found',
      {
        detail: `No mock handler yet: ${what}`,
      },
    );
  }),
];

/** Control first, then core, then the catch-all (without feature handlers: tests of core). */
export const handlersWithoutFeatures = [...controlHandlers, ...coreHandlers, ...catchAllHandlers];
