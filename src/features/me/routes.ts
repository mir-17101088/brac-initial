// My visits: a stamp for every district, by division.
import type { RouteObject } from 'react-router';
import { PATHS } from '../../lib/paths/index.ts';
import type { ShellHandle } from '../../lib/shell/index.ts';

export const routes: RouteObject[] = [
  {
    path: PATHS.me,
    lazy: async () => ({ Component: (await import('./MePage.tsx')).MePage }),
    handle: { tab: 'me', root: true, title: 'আমার দেখা' } satisfies ShellHandle,
  },
];
