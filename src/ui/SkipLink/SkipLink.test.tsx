import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { SkipLink } from './index.ts';

afterEach(cleanup);

describe('SkipLink', () => {
  it('links to #main and moves focus there', async () => {
    if (!('scrollIntoView' in Element.prototype))
      Object.assign(Element.prototype, { scrollIntoView() {} });
    const { container } = render(
      <>
        <SkipLink />
        <main id="main">
          <h1>হোম</h1>
        </main>
      </>,
    );
    const link = screen.getByRole('link', { name: 'মূল অংশে যান' });
    expect(link.getAttribute('href')).toBe('#main');
    expect(link.className).toBe('skip');
    fireEvent.click(link);
    const main = screen.getByRole('main');
    expect(document.activeElement).toBe(main);
    expect(main.getAttribute('tabindex')).toBe('-1');
    await expectNoAxeViolations(container);
  });
});
