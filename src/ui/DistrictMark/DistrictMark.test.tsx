import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { DistrictMark } from './index.ts';

afterEach(cleanup);

const PATH = 'M8 20L30 8L56 18L52 44L28 56L10 40Z';

describe('DistrictMark', () => {
  it('a decorative 64-grid svg at the given size', async () => {
    const { container } = render(<DistrictMark path={PATH} size={56} tone="district" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(svg.getAttribute('viewBox')).toBe('0 0 64 64');
    expect(svg.getAttribute('width')).toBe('56');
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(PATH);
    expect(svg.getAttribute('class')).toMatch(/_district_/);
    await expectNoAxeViolations(container);
  });

  it('defaults to 44 ink; outline keeps a non-scaling stroke', () => {
    const { container, rerender } = render(<DistrictMark path={PATH} />);
    const svg = () => container.querySelector('svg')!;
    expect(svg().getAttribute('width')).toBe('44');
    expect(svg().getAttribute('class')).toMatch(/_ink_/);
    rerender(<DistrictMark path={PATH} tone="outline" size={52} />);
    expect(svg().getAttribute('class')).toMatch(/_outline_/);
    expect(svg().querySelector('path')?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  });
});
