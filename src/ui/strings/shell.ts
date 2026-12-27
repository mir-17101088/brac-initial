import { defineStrings } from '../../i18n/index.ts';
import { bn } from './shell.bn.ts';

/** Strings for the F8c app shell (namespace `shell`). */
export const t = defineStrings('shell', bn, () => import('./shell.en.ts').then((m) => m.en));
