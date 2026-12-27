import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { ContentACatalogue } from './content-a.catalogue.tsx';

afterEach(cleanup);

describe('ContentACatalogue', () => {
  it('renders every F8b-a state without axe violations', async () => {
    const { container } = render(<ContentACatalogue />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(3);
    expect(screen.getAllByRole('img', { name: /১০০ জনে/ })).toHaveLength(4);
    // RichText cleans the sample asynchronously; the hostile bits never reach the DOM.
    await screen.findByRole('heading', { level: 3, name: 'চরের পথে' });
    expect(container.querySelector('script, [onclick], a[href^="javascript"]')).toBeNull();
    // Two chapter bars (two navs named অধ্যায়) exist only on this sheet; a page has one.
    await expectNoAxeViolations(container, ['landmark-unique']);
  });
});
