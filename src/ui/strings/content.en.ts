import type { EnDict } from '../../i18n/index.ts';
import type { bn } from './content.bn.ts';

// Proposed English (tracked suggestion for BRAC, M4).
export const en: EnDict<typeof bn> = {
  'district.suffix': 'District',

  'chapterBar.label': 'Chapters',
  'chapterBar.item': 'Chapter {n}: {name}',
  'door.prefix': 'Chapter {n}:',

  'hero.upazilas': 'Upazilas',
  'hero.branches': 'BRAC branches',
  'hero.area': 'Square kilometres',
  'hero.updated': 'Last updated: {date}',

  'tile.branches': '{n} branches',
  'tile.branchesOne': '{n} branch',

  'waffle.label': 'Of 100 people, {women} are women and {men} are men',
  'waffle.labelOther': 'Of 100 people, {women} are women, {men} are men and {other} other',
  'waffle.women': 'Women',
  'waffle.men': 'Men',
  'waffle.other': 'Other',
  'waffle.pct': '{n}%',
};
