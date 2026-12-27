// District core helpers (API-CONTRACT §11).
import type { Schema } from '../types.ts';

type CoreContent = Pick<Schema<'DistrictCore'>, 'tagline' | 'chapters'>;

/**
 * CR-5 "content coming": BRAC has not sent this district's content yet. The tagline is null
 * and no chapter has content. The district page still renders its template (name, mark,
 * stats, neighbours, map, offices) with the content-coming panel in place of the chapter
 * bar, and never requests the chapters (the server has none for it).
 */
export function isContentComing(core: CoreContent): boolean {
  return core.tagline === null && core.chapters.every((c) => !c.has_content);
}
