import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { Breadcrumb } from './index.ts';

afterEach(cleanup);

describe('Breadcrumb', () => {
  it('nav "অবস্থান" > ol; links, hidden "/" separators, the current item last', async () => {
    const { container } = render(
      <Breadcrumb
        items={[
          { label: 'হোম', href: '/' },
          { label: 'ঢাকা বিভাগ', href: '/districts?division=dhaka' },
          { label: 'রাজবাড়ী' },
        ]}
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'অবস্থান' });
    const list = within(nav).getByRole('list');
    expect(list.tagName).toBe('OL');
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['হোম', 'ঢাকা বিভাগ']);
    const current = nav.querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe('রাজবাড়ী');
    const seps = nav.querySelectorAll('[aria-hidden="true"]');
    expect(Array.from(seps).map((s) => s.textContent)).toEqual(['/', '/']);
    await expectNoAxeViolations(container);
  });

  it('a single link (the mobile hero division link) is not current', () => {
    render(<Breadcrumb items={[{ label: 'ঢাকা বিভাগ', href: '/districts?division=dhaka' }]} />);
    const link = screen.getByRole('link', { name: 'ঢাকা বিভাগ' });
    expect(link.hasAttribute('aria-current')).toBe(false);
  });
});
