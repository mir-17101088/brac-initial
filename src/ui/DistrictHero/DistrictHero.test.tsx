import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { DistrictHero } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

const PATH = 'M8 20L30 8L56 18L52 44L28 56L10 40Z';
const FIT = {
  wdth: { compact: 84, mobile: 92, tablet: 100, desktop: 100 },
  size: { compact: null, mobile: null, tablet: null, desktop: null },
};

describe('DistrictHero', () => {
  it('photo, identity row, fitted h1, tagline, toggle slot, stats and date', async () => {
    const { container } = render(
      <DistrictHero
        name="রাজবাড়ী"
        nameFit={FIT}
        markPath={PATH}
        division={{ label: 'ঢাকা বিভাগ', href: '/districts?division=dhaka' }}
        tagline="পদ্মাকূলের ঐতিহ্য ও সম্ভাবনাময় কৃষিভূমি"
        photo={<img src="/media/rajbari.webp" alt="পদ্মার চরে কাজে ব্যস্ত মানুষ" />}
        visited={
          <button type="button" aria-pressed="false">
            গিয়েছি
          </button>
        }
        stats={{ upazilas: 5, branches: 35, areaKm2: 1118.8 }}
        updatedAt="2026-10-01T09:00:00Z"
        statClassNames={{ areaKm2: 'pending' }}
      />,
    );
    expect(screen.getByRole('img', { name: 'পদ্মার চরে কাজে ব্যস্ত মানুষ' })).toBeTruthy();
    const h1 = screen.getByRole('heading', { level: 1, name: 'রাজবাড়ী জেলা' });
    expect(h1.style.getPropertyValue('--fit-m')).toBe('92');
    expect(screen.getByRole('link', { name: 'ঢাকা বিভাগ' }).getAttribute('href')).toBe(
      '/districts?division=dhaka',
    );
    expect(screen.getByText('পদ্মাকূলের ঐতিহ্য ও সম্ভাবনাময় কৃষিভূমি').tagName).toBe('P');
    expect(screen.getByRole('button', { name: 'গিয়েছি' })).toBeTruthy();
    const terms = screen.getAllByRole('term').map((d) => d.textContent);
    expect(terms).toEqual(['উপজেলা', 'ব্র্যাক শাখা', 'বর্গ কিলোমিটার']);
    const defs = screen.getAllByRole('definition');
    expect(defs[0]?.textContent).toBe('৫টি');
    expect(defs[1]?.querySelector('.vh')?.textContent).toBe('৩৫টি'); // the odometer
    expect(defs[1]?.className).toMatch(/_brac_/);
    expect(defs[2]?.textContent).toBe('~১,১১৯');
    expect(defs[2]?.parentElement?.className).toMatch(/pending/);
    expect(screen.getByText(/^সর্বশেষ হালনাগাদ: /).textContent).toBe(
      'সর্বশেষ হালনাগাদ: ১ অক্টোবর ২০২৬',
    );
    // two decorative marks: the identity row (44) and none on the photo
    const marks = container.querySelectorAll('svg[viewBox="0 0 64 64"]');
    expect(marks).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('no photo: the teal field with the white mark at 120; content coming hides the rest', async () => {
    const { container } = render(<DistrictHero name="রাজবাড়ী" markPath={PATH} tagline={null} />);
    const marks = container.querySelectorAll('svg[viewBox="0 0 64 64"]');
    expect(marks).toHaveLength(2);
    expect(marks[0]?.getAttribute('width')).toBe('120');
    expect(marks[0]?.getAttribute('class')).toMatch(/_white_/);
    expect(container.querySelector('dl')).toBeNull();
    expect(container.querySelector('p')).toBeNull();
    await expectNoAxeViolations(container);
  });

  it('English labels and Latin digits', async () => {
    await act(() => setLang('en'));
    render(
      <DistrictHero
        name="Rajbari"
        markPath={PATH}
        stats={{ upazilas: 5, branches: 1, areaKm2: 1119 }}
        updatedAt="2026-10-01"
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Rajbari District' })).toBeTruthy();
    expect(screen.getAllByRole('term').map((d) => d.textContent)).toEqual([
      'Upazilas',
      'BRAC branches',
      'Square kilometres',
    ]);
    expect(screen.getAllByRole('definition')[2]?.textContent).toBe('~1,119');
    expect(screen.getByText(/^Last updated: /)).toBeTruthy();
  });
});
