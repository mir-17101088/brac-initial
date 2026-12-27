// Short names for the generated contract types. Anything not aliased here is reachable as
// Schema<'Name'> (any key of components.schemas in api/openapi.yaml).
import type { components, operations, paths } from './generated/schema.d.ts';

export type { components, operations, paths };
export type Schemas = components['schemas'];
export type Schema<K extends keyof Schemas> = Schemas[K];

export type ApiLText = Schemas['LText'];
export type ApiLRich = Schemas['LRich'];
export type ApiImage = Schemas['Image'];
export type ApiImageVariant = Schemas['ImageVariant'];
export type Problem = Schemas['Problem'];
export type ApiFieldError = Schemas['FieldError'];
export type Me = Schemas['Me'];
export type User = Schemas['User'];
export type Prefs = Schemas['Prefs'];
export type PrefsUpdate = Schemas['PrefsUpdate'];
export type Theme = Schemas['Theme'];
