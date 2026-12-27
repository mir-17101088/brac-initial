import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { Tag } from './index.ts';

afterEach(cleanup);

describe('Tag', () => {
  it('variants, swatch, lang and abbreviation', async () => {
    const { container } = render(
      <ul>
        <Tag as="li">শিক্ষা</Tag>
        <Tag as="li" variant="new">
          নতুন
        </Tag>
        <Tag as="li" variant="sample">
          নমুনা
        </Tag>
        <Tag as="li" lang="en" title="BRAC Community Urban Programme" swatch="var(--color-magenta)">
          BCUP
        </Tag>
      </ul>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[1]?.className).toMatch(/_new_/);
    expect(items[2]?.className).toMatch(/_sample_/);
    const bcup = items[3];
    expect(bcup?.getAttribute('lang')).toBe('en');
    expect(bcup?.querySelector('abbr')?.getAttribute('title')).toBe(
      'BRAC Community Urban Programme',
    );
    expect(bcup?.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    await expectNoAxeViolations(container);
  });

  it('inherits the colour on a field', () => {
    render(<Tag tone="inherit">জরুরি</Tag>);
    expect(screen.getByText('জরুরি').className).toMatch(/_inherit_/);
  });
});
