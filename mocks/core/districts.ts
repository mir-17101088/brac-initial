// District core, the four chapters and offices (api/paths/districts.yaml).
//
// All 64 cores exist (CR-5). Chapters exist only for districts BRAC has sent content for
// (Rajbari, 82): the client never asks for the chapters of a content-coming district, and if
// something does, it gets 404 not_found. Offices exist only where the pipeline wrote a fixture
// (82 and 26); elsewhere 404, which the UI treats as an empty section. Nothing is invented.
import { CHAPTER_IDS, FILES, type ChapterId } from '../db/index.ts';
import { districtParam, fixture, MockProblem, route } from './kit.ts';

const isChapter = (v: string | undefined): v is ChapterId =>
  (CHAPTER_IDS as readonly string[]).includes(v ?? '');

export const districtHandlers = [
  route('get', '/districts/:district_id', {}, (ctx) =>
    fixture(ctx, FILES.core(districtParam(ctx.params.district_id))),
  ),

  route('get', '/districts/:district_id/chapters/:chapter', {}, (ctx) => {
    const id = districtParam(ctx.params.district_id);
    const chapter = ctx.params.chapter;
    if (!isChapter(chapter))
      throw new MockProblem(404, 'not_found', { detail: 'No such chapter.' });
    return fixture(ctx, FILES.chapter(id, chapter));
  }),

  route('get', '/districts/:district_id/offices', {}, (ctx) =>
    fixture(ctx, FILES.offices(districtParam(ctx.params.district_id))),
  ),
];
