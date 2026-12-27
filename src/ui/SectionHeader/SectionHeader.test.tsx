import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { SectionHeader } from './index.ts';

afterEach(cleanup);

describe('SectionHeader', () => {
  it('h3 by default, with id and the sub-line', async () => {
    const { container } = render(
      <SectionHeader
        id="programmes"
        title="ব্র্যাক কর্মসূচি, প্রকল্প ও প্রতিবেদন"
        sub="১২টি চলমান কর্মসূচি"
      />,
    );
    const h = screen.getByRole('heading', { level: 3 });
    expect(h.id).toBe('programmes');
    expect(h.textContent).toBe('ব্র্যাক কর্মসূচি, প্রকল্প ও প্রতিবেদন');
    expect(screen.getByText('১২টি চলমান কর্মসূচি').tagName).toBe('P');
    expect(container.firstElementChild?.tagName).toBe('HEADER');
    await expectNoAxeViolations(container);
  });

  it('h2 on other pages, h4 for a sub-section; no sub-line when omitted', () => {
    const { rerender, container } = render(<SectionHeader level={2} title="জেলাসমূহ" />);
    expect(screen.getByRole('heading', { level: 2 })).toBeTruthy();
    expect(container.querySelector('p')).toBeNull();
    rerender(<SectionHeader level={4} title="উপ-অংশ" />);
    expect(screen.getByRole('heading', { level: 4 })).toBeTruthy();
    expect(container.firstElementChild?.className).toMatch(/_sub_/);
  });

  it('on a field and before a photo take their classes', () => {
    const { container } = render(<SectionHeader title="দুর্যোগ" onField beforePhoto />);
    expect(container.firstElementChild?.className).toMatch(/_onField_/);
    expect(container.firstElementChild?.className).toMatch(/_beforePhoto_/);
  });
});
