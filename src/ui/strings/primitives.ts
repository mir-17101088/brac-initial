import { defineStrings } from '../../i18n/index.ts';
import { bn } from './primitives.bn.ts';

/** Strings for the F8a primitives (namespace `ui`). F8b/F8c: add `content.*` / `shell.*` files. */
export const t = defineStrings('ui', bn, () => import('./primitives.en.ts').then((m) => m.en));
