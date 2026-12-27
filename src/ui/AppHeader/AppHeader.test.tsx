import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import type { ThemePref } from '../MenuSheet/types.ts';
import { AppHeader, desktopNavItems, type HeaderVariant } from './index.ts';

afterEach(cleanup);

const NAV = desktopNavItems({
  districts: '/districts',
  map: '/map',
  stories: '/stories',
  mine: '/me',
});
const USER = { name: 'রহিমা খাতুন', initials: 'র', pin: '১২৩৪৫', role: 'শাখা ব্যবস্থাপক' };

function mobileBar(container: HTMLElement): HTMLElement {
  const bar = container.querySelector('header > div');
  if (!(bar instanceof HTMLElement)) throw new Error('no bar');
  return bar;
}

function Mobile({ variant }: { variant: HeaderVariant }) {
  return (
    <AppHeader
      variant={variant}
      lang="bn"
      backHref="/districts"
      onMenu={() => undefined}
      onShare={() => undefined}
      districtName="রাজবাড়ী"
      onDistrict={() => undefined}
      districtControls="switcher"
      title="আলোর পথে এক নারী উদ্যোক্তা"
    />
  );
}

describe('AppHeader (mobile variants)', () => {
  it('home: logo link and the menu button (haspopup dialog); no back', async () => {
    const { container } = render(<Mobile variant="home" />);
    const bar = mobileBar(container);
    expect(within(bar).getByRole('link', { name: 'ব্র্যাক হোম' })).toBeTruthy();
    const menu = within(bar).getByRole('button', { name: 'মেনু' });
    expect(menu.getAttribute('aria-haspopup')).toBe('dialog');
    expect(within(bar).queryByRole('link', { name: 'পেছনে' })).toBeNull();
    expect(container.querySelector('header')?.className).not.toMatch(/scrolled/);
    await expectNoAxeViolations(container);
  });

  it('district-top: back, logo, share, search; the district button is hidden', async () => {
    const { container } = render(<Mobile variant="district-top" />);
    const bar = mobileBar(container);
    const names = within(bar)
      .getAllByRole('link')
      .concat(within(bar).getAllByRole('button'))
      .map((el) => el.getAttribute('aria-label') ?? el.textContent);
    expect(names).toEqual(['পেছনে', 'ব্র্যাক হোম', 'খুঁজুন', 'শেয়ার']);
    const district = bar.querySelector('button[aria-haspopup="dialog"]');
    expect(district?.getAttribute('aria-hidden')).toBe('true');
    expect(district?.getAttribute('tabindex')).toBe('-1');
    await expectNoAxeViolations(container);
  });

  it('district-scrolled: the district button replaces the logo; the rule shows', async () => {
    const onDistrict = vi.fn();
    const { container } = render(
      <AppHeader
        variant="district-scrolled"
        lang="bn"
        districtName="রাজবাড়ী"
        onDistrict={onDistrict}
        districtControls="switcher"
        onShare={() => undefined}
      />,
    );
    const btn = screen.getByRole('button', { name: 'রাজবাড়ী জেলা বদলান' });
    expect(btn.getAttribute('aria-haspopup')).toBe('dialog');
    expect(btn.getAttribute('aria-controls')).toBe('switcher');
    fireEvent.click(btn);
    expect(onDistrict).toHaveBeenCalledOnce();
    const logo = container.querySelector('a[aria-label="ব্র্যাক হোম"]');
    expect(logo?.getAttribute('tabindex')).toBe('-1');
    expect(screen.queryByRole('link', { name: 'ব্র্যাক হোম' })).toBeNull();
    expect(container.querySelector('header')?.className).toMatch(/scrolled/);
    await expectNoAxeViolations(container);
  });

  it('detail: back, one-line title, share; hidden adds the hide class', () => {
    const { container, rerender } = render(<Mobile variant="detail" />);
    const bar = mobileBar(container);
    expect(within(bar).getByText('আলোর পথে এক নারী উদ্যোক্তা')).toBeTruthy();
    expect(within(bar).getByRole('link', { name: 'পেছনে' }).getAttribute('href')).toBe(
      '/districts',
    );
    expect(within(bar).getByRole('button', { name: 'শেয়ার' })).toBeTruthy();
    expect(within(bar).queryByRole('button', { name: 'মেনু' })).toBeNull();
    rerender(<AppHeader variant="detail" lang="bn" hidden />);
    expect(container.querySelector('header')?.className).toMatch(/hidden/);
  });
});

function Desktop({ onSignOut }: { onSignOut?: () => void }) {
  const [theme, setTheme] = useState<ThemePref>('system');
  return (
    <>
      <AppHeader
        variant="home"
        lang="bn"
        onMenu={() => undefined}
        desktop={{
          nav: NAV,
          current: 'map',
          contributeHref: '/contribute',
          onLangChange: () => undefined,
          user: USER,
          reviewCount: 3,
          onSignOut,
          theme,
          onThemeChange: setTheme,
        }}
      />
      <p>বাইরে</p>
    </>
  );
}

describe('AppHeader (desktop)', () => {
  it('main nav with the current page, language toggle, তথ্য দিন, the avatar button', async () => {
    const { container } = render(<Desktop />);
    const nav = screen.getByRole('navigation', { name: 'প্রধান' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual([
      'সব জেলা',
      'মানচিত্র',
      'ছবি ও গল্প',
      'আমার দেখা',
    ]);
    expect(links[1]?.getAttribute('aria-current')).toBe('page');
    expect(links[0]?.hasAttribute('aria-current')).toBe(false);
    expect(screen.getByRole('group', { name: 'ভাষা' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'তথ্য দিন' }).getAttribute('href')).toBe('/contribute');
    const avatar = screen.getByRole('button', { name: 'আপনার অ্যাকাউন্ট' });
    expect(avatar.getAttribute('aria-expanded')).toBe('false');
    expect(avatar.hasAttribute('aria-controls')).toBe(false);
    await expectNoAxeViolations(container);
  });

  it('UserMenu: a disclosure with the account nav, review row, theme radiogroup; Esc returns focus', async () => {
    const { container } = render(<Desktop onSignOut={() => undefined} />);
    const avatar = screen.getByRole('button', { name: 'আপনার অ্যাকাউন্ট' });
    avatar.focus();
    fireEvent.click(avatar);
    expect(avatar.getAttribute('aria-expanded')).toBe('true');
    const id = avatar.getAttribute('aria-controls');
    expect(id).toBeTruthy();
    const panel = document.getElementById(id ?? '');
    expect(panel).toBeTruthy();
    expect(screen.queryByRole('menu')).toBeNull();
    const nav = screen.getByRole('navigation', { name: 'আপনার অ্যাকাউন্ট' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['প্রোফাইল', 'আমার জমা দেওয়া তথ্য', 'যাচাইয়ের তালিকা৩ ৩টি অপেক্ষমাণ']);
    expect(within(nav).getByRole('link', { name: 'যাচাইয়ের তালিকা ৩টি অপেক্ষমাণ' })).toBeTruthy();
    expect(within(nav).getByRole('button', { name: 'সাইন আউট' })).toBeTruthy();
    const theme = screen.getByRole('radiogroup', { name: 'থিম' });
    fireEvent.click(within(theme).getByRole('radio', { name: 'গাঢ়' }));
    expect(within(theme).getByRole('radio', { name: 'গাঢ়' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByText('সিস্টেম: ডিভাইসের থিম অনুযায়ী')).toBeTruthy();
    await expectNoAxeViolations(container);

    within(theme).getByRole('radio', { name: 'গাঢ়' }).focus();
    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });
    expect(avatar.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(id ?? '')).toBeNull();
    expect(document.activeElement).toBe(avatar);
  });

  it('a click outside closes the panel', () => {
    render(<Desktop />);
    const avatar = screen.getByRole('button', { name: 'আপনার অ্যাকাউন্ট' });
    fireEvent.click(avatar);
    expect(avatar.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByText('বাইরে'));
    expect(avatar.getAttribute('aria-expanded')).toBe('false');
  });
});
