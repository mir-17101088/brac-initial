import type { Schema } from '../../api/index.ts';

// The unfinished text stays on this phone until it is sent.
const KEY = 'bd.draft.contribute';
export interface Draft {
  district: string;
  section: Schema<'CorrectionSection'>;
  text: string;
}
const EMPTY: Draft = { district: '', section: 'office', text: '' };

export function readDraft(): Draft {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Draft>) };
  } catch {
    return EMPTY;
  }
}
export function writeDraft(d: Draft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // Private mode: the text stays on screen only.
  }
}
export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
