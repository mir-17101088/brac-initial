import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { TabBar } from './index.ts';

afterEach(cleanup);

const HREFS = { home: '/', search: '/search', map: '/map', mine: '/me' };

describe('TabBar', () => {
  it('nav "প্রধান" with four tabs in order; the current tab is aria-current="page"', async () => {
    const { container } = render(<TabBar hrefs={HREFS} current="map" lang="bn" />);
    const nav = screen.getByRole('navigation', { name: 'প্রধান' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['হোম', 'খুঁজুন', 'মানচিত্র', 'আমার দেখা']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/', '/search', '/map', '/me']);
    expect(links[2]?.getAttribute('aria-current')).toBe('page');
    expect(links.filter((a) => a.hasAttribute('aria-current'))).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('a badge reads as "nটি নতুন" in the link name', async () => {
    const { container } = render(
      <TabBar hrefs={HREFS} current="home" badges={{ mine: 2 }} lang="bn" />,
    );
    const mine = screen.getByRole('link', { name: 'আমার দেখা ২টি নতুন' });
    expect(mine.querySelector('[aria-hidden="true"]:not(svg)')?.textContent).toBe('২');
    await expectNoAxeViolations(container);
  });

  it('no badge for zero', () => {
    render(<TabBar hrefs={HREFS} badges={{ mine: 0 }} lang="bn" />);
    expect(screen.getByRole('link', { name: 'আমার দেখা' })).toBeTruthy();
  });
});
