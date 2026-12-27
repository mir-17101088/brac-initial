// Public surface of src/api (ARCHITECTURE §2: only client.ts calls fetch).
export {
  createApiClient,
  type ApiClient,
  type ApiClientOptions,
  type ApiData,
  type ApiPath,
} from './client.ts';
export type { ApiAuth } from './auth.ts';
export {
  ApiError,
  ERRORS,
  codeForStatus,
  isApiError,
  type ApiErrorCode,
  type ApiFieldIssue,
  type ClientErrorCode,
  type ErrorSpec,
  type ErrorUi,
  type ServerErrorCode,
} from './errors.ts';
export {
  CAPABILITIES,
  CAPABILITY_SCOPE,
  CAPABILITY_TIERS,
  type Capability,
  type CapabilityScope,
} from './generated/capabilities.ts';
export {
  codePointLength,
  fromPlain,
  hasEnglish,
  isLText,
  resolveLRich,
  type ResolvedRich,
} from './adapters/ltext.ts';
export {
  pictureView,
  SLOT_RATIOS,
  usefulWidths,
  type ImageSlot,
  type PictureOptions,
  type PictureSource,
  type PictureView,
} from './adapters/image.ts';
export { isContentComing } from './adapters/district.ts';
export {
  initPendingMarkers,
  parsePendingHeader,
  pendingKind,
  pendingProps,
  PENDING_KINDS,
  SHOW_PENDING,
  type PendingItem,
  type PendingKind,
  type PendingProps,
} from './pending.ts';
export type * from './types.ts';
export { ApiClientProvider, useApiClient } from './context.tsx';
export { atlasQueries } from './atlas-queries.ts';
export { useVisits, type Visits } from './use-visits.ts';
export { matchDistricts, nearestDistricts } from './district-names.ts';
export {
  useAtlasIndex,
  useMyDistrict,
  useOfficeSearch,
  type Atlas,
  type AtlasDistrict,
  type AtlasIndex,
} from './use-atlas.ts';
export {
  ADMIN_AREAS_KEY,
  adminAreasQuery,
  ME_KEY,
  meQuery,
  type AdminAreasData,
  type MeData,
} from './shared-queries.ts';
