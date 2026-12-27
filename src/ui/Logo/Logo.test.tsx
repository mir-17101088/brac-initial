import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { Logo, LogoLink } from './index.ts';

afterEach(cleanup);

describe('Logo', () => {
  it('as the home link: named by the link, the SVG hidden', async () => {
    const { container } = render(<LogoLink width={72} />);
    const link = screen.getByRole('link', { name: 'ব্র্যাক হোম' });
    expect(link.getAttribute('href')).toBe('/');
    const svg = link.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('width')).toBe('72');
    expect(svg?.getAttribute('height')).toBe('24');
    await expectNoAxeViolations(container);
  });

  it('standalone (footer): an image named ব্র্যাক, white tone', async () => {
    const { container } = render(<Logo width={90} tone="white" labelled />);
    const img = screen.getByRole('img', { name: 'ব্র্যাক' });
    expect(img.getAttribute('class')).toMatch(/_white_/);
    expect(img.getAttribute('height')).toBe('30');
    await expectNoAxeViolations(container);
  });
});
