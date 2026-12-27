import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { LinkProvider, type LinkComponent } from '../TextLink/index.ts';
import { DistrictTile } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

const PATH = 'M8 20L30 8L56 18L52 44L28 56L10 40Z';

describe('DistrictTile', () => {
  it('a link with the mark, name and branch count', async () => {
    const { container } = render(
      <DistrictTile href="/districts/rajbari" name="রাজবাড়ী" markPath={PATH} branches={35} />,
    );
    const link = screen.getByRole('link', { name: 'রাজবাড়ী ৩৫টি শাখা' });
    expect(link.getAttribute('href')).toBe('/districts/rajbari');
    expect(link.getAttribute('aria-current')).toBeNull();
    expect(link.className).toMatch(/\btap\b/);
    expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    await expectNoAxeViolations(container);
  });

  it('current: aria-current="page" and the 2px edge; rail width; custom meta', () => {
    render(
      <DistrictTile
        href="/districts/faridpur"
        name="ফরিদপুর"
        markPath={PATH}
        current
        rail
        meta="৯টি উপজেলা"
      />,
    );
    const link = screen.getByRole('link', { current: 'page' });
    expect(link.className).toMatch(/_current_/);
    expect(link.className).toMatch(/_rail_/);
    expect(link.textContent).toContain('৯টি উপজেলা');
  });

  it('renders through the app link provider; English plural', async () => {
    await act(() => setLang('en'));
    const Router: LinkComponent = ({ href, children, ...rest }) => (
      <a data-router="1" href={href} {...rest}>
        {children}
      </a>
    );
    render(
      <LinkProvider component={Router}>
        <DistrictTile href="/en/districts/x" name="Bandarban" markPath={PATH} branches={1} />
      </LinkProvider>,
    );
    const link = screen.getByRole('link', { name: 'Bandarban 1 branch' });
    expect(link.getAttribute('data-router')).toBe('1');
  });
});
