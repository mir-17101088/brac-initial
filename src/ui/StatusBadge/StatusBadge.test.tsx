import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { StatusBadge, type BadgeStatus } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

const CASES: ReadonlyArray<[BadgeStatus, string, string, string]> = [
  ['draft', 'খসড়া', 'Draft', 'draft'],
  ['submitted', 'যাচাইয়ের অপেক্ষায়', 'Awaiting review', 'pending'],
  ['in_review', 'যাচাইয়ের অপেক্ষায়', 'Awaiting review', 'pending'],
  ['returned', 'সংশোধনের জন্য ফেরত', 'Returned for changes', 'returned'],
  ['approved', 'প্রকাশিত', 'Published', 'approved'],
  ['rejected', 'বাতিল', 'Rejected', 'rejected'],
  ['withdrawn', 'ফিরিয়ে নেওয়া', 'Withdrawn', 'withdrawn'],
  ['overdue', 'সময় পেরিয়েছে', 'Overdue', 'overdue'],
];

describe('StatusBadge', () => {
  it.each(CASES)('%s reads "%s" with its tone class', async (status, bn, _en, tone) => {
    const { container } = render(<StatusBadge status={status} />);
    const badge = container.firstElementChild as HTMLElement;
    expect(badge.textContent).toBe(status === 'overdue' ? `!${bn}` : bn);
    expect(badge.className).toMatch(new RegExp(`_${tone}_`));
    // glyphs are decorative
    badge.querySelectorAll('svg, [aria-hidden]').forEach((g) => {
      expect(g.getAttribute('aria-hidden')).toBe('true');
    });
    await expectNoAxeViolations(container);
  });

  it.each(CASES)('%s reads "%s" in English', async (status, _bn, en) => {
    await act(() => setLang('en'));
    const { container } = render(<StatusBadge status={status} />);
    expect(container.textContent?.replace(/^!/, '')).toBe(en);
  });

  it('glyphs per status: none for draft and withdrawn', () => {
    const { container } = render(
      <>
        <StatusBadge status="draft" />
        <StatusBadge status="withdrawn" />
        <StatusBadge status="approved" />
      </>,
    );
    const [draft, withdrawn, approved] = Array.from(container.children);
    expect(draft?.querySelector('svg')).toBeNull();
    expect(withdrawn?.querySelector('svg')).toBeNull();
    expect(approved?.querySelector('svg')).not.toBeNull();
  });
});
