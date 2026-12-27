import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { WaffleChart, waffleParts } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

describe('waffleParts', () => {
  it('rounds to whole squares that always sum to 100', () => {
    expect(waffleParts(82)).toEqual({ women: 82, men: 18, other: 0 });
    expect(waffleParts(82.4)).toEqual({ women: 82, men: 18, other: 0 });
    expect(waffleParts(82.6)).toEqual({ women: 83, men: 17, other: 0 });
    expect(waffleParts(33.4, 33.3)).toEqual({ women: 34, men: 33, other: 33 });
    expect(waffleParts(60.5, 0.5)).toEqual({ women: 61, men: 39, other: 0 });
    // Equal remainders (.4 and .4): the larger part takes the square.
    expect(waffleParts(70.2, 1.4)).toEqual({ women: 70, men: 29, other: 1 });
    for (const [w, o] of [
      [12.5, 0.4],
      [49.95, 0.1],
      [0, 0],
      [100, 0],
    ] as const) {
      const p = waffleParts(w, o);
      expect(p.women + p.men + p.other).toBe(100);
    }
  });

  it('clamps out-of-range input', () => {
    expect(waffleParts(140)).toEqual({ women: 100, men: 0, other: 0 });
    expect(waffleParts(-5)).toEqual({ women: 0, men: 100, other: 0 });
    expect(waffleParts(80, 40)).toEqual({ women: 67, men: 0, other: 33 });
  });
});

describe('WaffleChart', () => {
  it('a captioned figure: 100 cells in one img, magenta fill vs outline, text legend', async () => {
    const { container } = render(
      <WaffleChart
        women={82}
        caption={
          <>
            প্রতি ১০০ জন অংশগ্রহণকারীর মধ্যে <strong>৮২ জন নারী</strong>
          </>
        }
      />,
    );
    const figure = container.querySelector('figure')!;
    expect(figure.querySelector('figcaption strong')?.textContent).toBe('৮২ জন নারী');
    const img = screen.getByRole('img', { name: '১০০ জনে ৮২ জন নারী, ১৮ জন পুরুষ' });
    expect(img.children).toHaveLength(100);
    expect(img.querySelectorAll('[class*="_women_"]')).toHaveLength(82);
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['নারী ৮২%', 'পুরুষ ১৮%']);
    expect(items[0]?.querySelector('[aria-hidden="true"]')?.className).toMatch(/_women_/);
    await expectNoAxeViolations(container);
  });

  it('other (D18) as a third, ink-muted part', async () => {
    const { container } = render(<WaffleChart women={70.2} other={1.4} />);
    expect(container.querySelector('figcaption')).toBeNull();
    const img = screen.getByRole('img', {
      name: '১০০ জনে ৭০ জন নারী, ২৯ জন পুরুষ, ১ জন অন্যান্য',
    });
    expect(img.querySelectorAll('[class*="_other_"]')).toHaveLength(1);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'নারী ৭০%',
      'পুরুষ ২৯%',
      'অন্যান্য ১%',
    ]);
    await expectNoAxeViolations(container);
  });

  it('English labels with Latin digits', async () => {
    await act(() => setLang('en'));
    render(<WaffleChart women={82} />);
    expect(
      screen.getByRole('img', { name: 'Of 100 people, 82 are women and 18 are men' }),
    ).toBeTruthy();
    expect(screen.getAllByRole('listitem')[1]?.textContent).toBe('Men 18%');
  });

  it('the split bar: one img, widths from the whole shares, legend with bold shares', async () => {
    const { container } = render(<WaffleChart women={82} variant="bar" />);
    const img = screen.getByRole('img', { name: '১০০ জনে ৮২ জন নারী, ১৮ জন পুরুষ' });
    const segs = Array.from(img.children) as HTMLElement[];
    expect(segs.map((s) => s.style.width)).toEqual(['82%', '18%']);
    expect(segs[0]?.className).toMatch(/_women_/);
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['নারী ৮২%', 'পুরুষ ১৮%']);
    expect(items[0]?.querySelector('strong')?.className).toMatch(/_share_/);
    await expectNoAxeViolations(container);
  });

  it('the split bar with other puts it between; empty parts draw no segment', () => {
    render(<WaffleChart women={100} other={0} variant="bar" />);
    const img = screen.getByRole('img');
    expect(img.children).toHaveLength(1);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'নারী ১০০%',
      'অন্যান্য ০%',
      'পুরুষ ০%',
    ]);
  });

  it('missing data renders nothing', () => {
    const { container } = render(<WaffleChart women={Number.NaN} />);
    expect(container.innerHTML).toBe('');
  });
});
