import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { installDialogShim } from '../testing/dialog.ts';
import Catalogue, { CATALOGUES } from './Catalogue.tsx';
import { CATALOGUE_PATH, loadCatalogue } from './index.ts';

beforeAll(installDialogShim);
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove('lite');
});

describe('/__catalogue', () => {
  it('collects every *Catalogue export through the glob slot', () => {
    const names = CATALOGUES.map((c) => c.name);
    expect(names).toContain('PrimitivesCatalogue');
    expect(names).toContain('ShellCatalogue');
    expect(CATALOGUE_PATH).toBe('/__catalogue');
    expect(loadCatalogue).toBeTypeOf('function');
  });

  it('page controls set the theme attributes and Lite', () => {
    render(<Catalogue />);
    const root = document.getElementById('bd-catalogue');
    expect(root).toBeTruthy();
    const theme = screen.getByRole('radiogroup', { name: 'Theme' });
    fireEvent.click(within(theme).getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme-pref')).toBe('dark');
    fireEvent.click(within(theme).getByRole('radio', { name: 'Light' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    fireEvent.click(screen.getByRole('switch', { name: 'Lite' }));
    expect(document.documentElement.classList.contains('lite')).toBe(true);
  });

  it('the shell catalogue renders without axe violations', async () => {
    const shell = CATALOGUES.find((c) => c.name === 'ShellCatalogue');
    if (!shell) throw new Error('no ShellCatalogue');
    const { container } = render(<shell.Component />);
    expect(container.querySelectorAll('header').length).toBeGreaterThan(5);
    expect(screen.getByRole('contentinfo')).toBeTruthy();
    expect(screen.getAllByRole('status').length).toBeGreaterThanOrEqual(2);
    // The catalogue repeats landmarks on purpose (two tab bars, two breadcrumbs, every header
    // variant); in the app each appears once per breakpoint.
    await expectNoAxeViolations(container, ['landmark-unique']);
  });
});
