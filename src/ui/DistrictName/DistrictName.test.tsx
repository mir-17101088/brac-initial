import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { DistrictName, type NameFit } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

const FIT: NameFit = {
  wdth: { compact: 82, mobile: 88, tablet: 100, desktop: 100 },
  size: { compact: 52, mobile: null, tablet: null, desktop: null },
};

describe('DistrictName', () => {
  it('an h1 named "<name> জেলা", with the name-fit variables inline', async () => {
    const { container } = render(<DistrictName name="রাজবাড়ী" fit={FIT} />);
    const h1 = screen.getByRole('heading', { level: 1, name: 'রাজবাড়ী জেলা' });
    expect(h1.className).toMatch(/district-name/);
    expect(h1.querySelector('.vh')?.textContent).toBe('জেলা');
    expect(h1.style.getPropertyValue('--fit-c')).toBe('82');
    expect(h1.style.getPropertyValue('--fit-m')).toBe('88');
    expect(h1.style.getPropertyValue('--fit-d')).toBe('100');
    expect(h1.style.getPropertyValue('--fs-c')).toBe('52px');
    expect(h1.style.getPropertyValue('--fs-m')).toBe('');
    await expectNoAxeViolations(container);
  });

  it('no fit = no variables (wdth 100); h2 when asked; English suffix', async () => {
    await act(() => setLang('en'));
    render(<DistrictName name="Rajbari" fit={null} as="h2" lang="en" />);
    const h = screen.getByRole('heading', { level: 2, name: 'Rajbari District' });
    expect(h.getAttribute('style')).toBeNull();
    expect(h.getAttribute('lang')).toBe('en');
  });
});
