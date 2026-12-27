import { defineStrings } from '../../i18n/index.ts';
import { bn } from './content.bn.ts';

/** Strings for the F8b content components (namespace `content`). */
export const t = defineStrings('content', bn, () => import('./content.en.ts').then((m) => m.en));
