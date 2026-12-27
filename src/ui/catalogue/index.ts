import type { ComponentType } from 'react';

/** The route F9 registers when `loadCatalogue` is non-null. */
export const CATALOGUE_PATH = '/__catalogue';

/**
 * Dev and demo builds only (gated like the demo pending markers): null in production, so the
 * dynamic import and the whole catalogue chunk are dropped from the build.
 */
export const loadCatalogue: (() => Promise<{ default: ComponentType }>) | null =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_PENDING === '1'
    ? () => import('./Catalogue.tsx')
    : null;
