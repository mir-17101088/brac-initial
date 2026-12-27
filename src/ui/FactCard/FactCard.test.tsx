import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { FactCard } from './index.ts';

afterEach(cleanup);

describe('FactCard', () => {
  it('a dl of facts: dt, value dd, optional detail dd', async () => {
    const { container } = render(
      <FactCard
        facts={[
          { id: 'area', label: 'আয়তন', value: '১,১১৯ বর্গ কিমি' },
          { id: 'pop', label: 'জনসংখ্যা', value: '১১.৯ লাখ', detail: 'আদমশুমারি ২০২২' },
          { id: 'rivers', label: 'প্রধান নদী', value: '৬টি', className: 'pending' },
        ]}
      />,
    );
    const dl = container.querySelector('dl')!;
    expect(dl.className).toMatch(/_cDistrict_/);
    const facts = Array.from(dl.children);
    expect(facts).toHaveLength(3);
    expect(facts.map((f) => f.firstElementChild?.tagName)).toEqual(['DT', 'DT', 'DT']);
    expect(facts[1]?.querySelectorAll('dd')).toHaveLength(2);
    expect(screen.getByText('আদমশুমারি ২০২২').className).toMatch(/_detail_/);
    expect(facts[2]?.className).toMatch(/pending/);
    await expectNoAxeViolations(container);
  });

  it('takes another chapter ink', () => {
    const { container } = render(
      <FactCard chapter="context" facts={[{ label: 'এনজিও', value: '৪৫টি' }]} />,
    );
    expect(container.querySelector('dl')?.className).toMatch(/_cContext_/);
  });
});
