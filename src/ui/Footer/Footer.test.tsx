import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { Footer } from './index.ts';

afterEach(cleanup);

const HREFS = {
  districts: '/districts',
  map: '/map',
  stories: '/stories',
  awards: '/awards',
  reports: '/reports',
  contribute: '/contribute',
  mine: '/me',
  help: '/help',
  privacy: '/privacy',
};

describe('Footer', () => {
  it('contentinfo with the labelled white logo, nav "ফুটার" and the update date', async () => {
    const { container } = render(
      <Footer hrefs={HREFS} lang="bn" onLangChange={() => undefined} updated="১২ অক্টোবর ২০২৬" />,
    );
    expect(screen.getByRole('contentinfo')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'ব্র্যাক' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'ফুটার' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual([
      'সব জেলা',
      'মানচিত্র',
      'ছবি ও গল্প',
      'পুরস্কার বিজয়ী',
      'প্রতিবেদন',
      'তথ্য দিন',
      'আমার দেখা',
      'সহায়তা',
      'গোপনীয়তা',
    ]);
    expect(screen.getByText('তথ্য হালনাগাদ: ১২ অক্টোবর ২০২৬')).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it('the other language: lang + hreflang on the link (mobile list and desktop toggle)', async () => {
    const onLang = vi.fn();
    const { container } = render(
      <Footer hrefs={HREFS} lang="bn" onLangChange={onLang} langHref="/en/" updated="১২ অক্টোবর" />,
    );
    const en = screen.getAllByRole('link', { name: 'English' });
    expect(en).toHaveLength(2);
    for (const a of en) {
      expect(a.getAttribute('lang')).toBe('en');
      expect(a.getAttribute('hreflang')).toBe('en');
    }
    fireEvent.click(en[0] as HTMLElement);
    expect(onLang).toHaveBeenCalledWith('en');
    await expectNoAxeViolations(container);
  });
});
