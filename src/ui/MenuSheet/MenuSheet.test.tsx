import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Lang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { installDialogShim } from '../testing/dialog.ts';
import { MenuSheet, menuItems, type ThemePref } from './index.ts';

beforeAll(installDialogShim);
afterEach(cleanup);

const ITEMS = menuItems({
  home: '/',
  districts: '/districts',
  map: '/map',
  stories: '/stories',
  awards: '/awards',
  reports: '/reports',
  contribute: '/contribute',
  submissions: '/me/submissions',
});

function Harness({
  reviewCount,
  onTheme,
}: {
  reviewCount?: number;
  onTheme?: (t: ThemePref) => void;
}) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemePref>('system');
  const [lang, setLang] = useState<Lang>('bn');
  const [lite, setLite] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        মেনু খুলুন
      </button>
      <MenuSheet
        open={open}
        onClose={() => setOpen(false)}
        user={{ name: 'রহিমা খাতুন', initials: 'র', pin: '১২৩৪৫', role: 'শাখা ব্যবস্থাপক' }}
        items={ITEMS}
        current="home"
        reviewCount={reviewCount}
        helpHref="/help"
        privacyHref="/privacy"
        lang={lang}
        onLangChange={setLang}
        theme={theme}
        onThemeChange={(t) => {
          onTheme?.(t);
          setTheme(t);
        }}
        dataSaver={lite}
        onDataSaverChange={setLite}
        onSignOut={() => undefined}
        updated="১২ অক্টোবর ২০২৬"
      />
    </>
  );
}

describe('MenuSheet', () => {
  it('a modal dialog "মেনু"; focus on close; Esc returns focus to the menu button', async () => {
    const { container } = render(<Harness />);
    const opener = screen.getByRole('button', { name: 'মেনু খুলুন' });
    opener.focus();
    fireEvent.click(opener);
    const dlg = screen.getByRole('dialog', { name: 'মেনু' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'বন্ধ করুন' }));
    expect(screen.getByRole('link', { name: 'ব্র্যাক হোম' })).toBeTruthy();
    expect(screen.getByText('পিন ১২৩৪৫, শাখা ব্যবস্থাপক')).toBeTruthy();
    expect(screen.getByText('তথ্য হালনাগাদ: ১২ অক্টোবর ২০২৬')).toBeTruthy();
    await expectNoAxeViolations(container);

    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });
    await waitFor(() => expect(dlg.hasAttribute('open')).toBe(false));
    expect(document.activeElement).toBe(opener);
  });

  it('nav rows in board order; the current row is aria-current="page"', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'মেনু খুলুন' }));
    const nav = screen.getByRole('navigation', { name: 'মেনু' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual([
      'হোম',
      'সব জেলা',
      'মানচিত্র',
      'ছবি ও গল্প',
      'পুরস্কার বিজয়ী',
      'প্রতিবেদন',
      'তথ্য দিন',
      'আমার জমা দেওয়া তথ্য',
      'সহায়তা',
      'গোপনীয়তা',
    ]);
    expect(links[0]?.getAttribute('aria-current')).toBe('page');
    expect(links[1]?.hasAttribute('aria-current')).toBe(false);
    expect(screen.queryByRole('link', { name: /যাচাইয়ের তালিকা/ })).toBeNull();
  });

  it('the review row only with reviewCount, its badge read as "nটি অপেক্ষমাণ"', async () => {
    const { container } = render(<Harness reviewCount={3} />);
    fireEvent.click(screen.getByRole('button', { name: 'মেনু খুলুন' }));
    const review = screen.getByRole('link', { name: 'যাচাইয়ের তালিকা ৩টি অপেক্ষমাণ' });
    expect(review.getAttribute('href')).toBe('/review');
    await expectNoAxeViolations(container);
  });

  it('settings: language and theme are radiogroups; data saver is a switch', () => {
    const onTheme = vi.fn();
    render(<Harness onTheme={onTheme} />);
    fireEvent.click(screen.getByRole('button', { name: 'মেনু খুলুন' }));
    const theme = screen.getByRole('radiogroup', { name: 'থিম' });
    const radios = within(theme).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['সিস্টেম', 'হালকা', 'গাঢ়']);
    fireEvent.click(within(theme).getByRole('radio', { name: 'গাঢ়' }));
    expect(onTheme).toHaveBeenCalledWith('dark');
    expect(within(theme).getByRole('radio', { name: 'গাঢ়' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    const lang = screen.getByRole('radiogroup', { name: 'ভাষা' });
    expect(within(lang).getByRole('radio', { name: 'English' }).getAttribute('lang')).toBe('en');
    const sw = screen.getByRole('switch', { name: 'ডেটা সাশ্রয়' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('button', { name: 'সাইন আউট' })).toBeTruthy();
  });
});
