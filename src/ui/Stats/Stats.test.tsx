import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { StatRow, StatTriplet } from './index.ts';

afterEach(cleanup);

describe('StatTriplet', () => {
  it('a dl of term/definition pairs, dt first in the DOM; BRAC figure magenta', async () => {
    const { container } = render(
      <StatTriplet
        items={[
          { id: 'u', label: 'উপজেলা', value: '৫টি' },
          { id: 'b', label: 'ব্র্যাক শাখা', value: '৩৫টি', brac: true },
          { id: 'a', label: 'বর্গ কিলোমিটার', value: '~১,১১৯', className: 'pending' },
        ]}
      />,
    );
    const dl = container.querySelector('dl')!;
    const cells = Array.from(dl.children);
    expect(cells).toHaveLength(3);
    expect(cells.map((c) => c.firstElementChild?.tagName)).toEqual(['DT', 'DT', 'DT']);
    expect(screen.getByText('৩৫টি').className).toMatch(/_brac_/);
    expect(screen.getByText('৫টি').className).not.toMatch(/_brac_/);
    expect(cells[2]?.className).toMatch(/pending/);
    expect(screen.getAllByRole('term')).toHaveLength(3);
    expect(screen.getAllByRole('definition')).toHaveLength(3);
    await expectNoAxeViolations(container);
  });

  it('a missing value is simply left out', () => {
    const { container } = render(
      <StatTriplet items={[{ label: 'উপজেলা', value: '৫টি' }]} aria-label="পরিসংখ্যান" />,
    );
    expect(container.querySelector('dl')?.children).toHaveLength(1);
  });
});

describe('StatRow', () => {
  it('rows of term and magenta figure', async () => {
    const { container } = render(
      <StatRow
        items={[
          { label: 'কর্মী', value: '৫৫০+' },
          { label: 'চলমান কর্মসূচি', value: '১২টি' },
          { label: 'সেবা পেয়েছেন', value: '৩.৫ লাখ' },
        ]}
      />,
    );
    const rows = Array.from(container.querySelector('dl')!.children);
    expect(rows).toHaveLength(3);
    const first = rows[0] as HTMLElement;
    expect(within(first).getByRole('term').textContent).toBe('কর্মী');
    expect(within(first).getByRole('definition').className).toMatch(/_brac_/);
    await expectNoAxeViolations(container);
  });
});
