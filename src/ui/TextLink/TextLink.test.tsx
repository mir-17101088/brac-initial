import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { LinkProvider, TextButton, TextLink, type LinkComponent } from './index.ts';

afterEach(cleanup);

describe('TextLink', () => {
  it('internal link with the arrow; through the provider', async () => {
    const RouterAnchor: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-router="">
        {children}
      </a>
    );
    const { container } = render(
      <LinkProvider component={RouterAnchor}>
        <TextLink href="/districts">সব জেলা</TextLink>
      </LinkProvider>,
    );
    const link = screen.getByRole('link', { name: 'সব জেলা' });
    expect(link.hasAttribute('data-router')).toBe(true);
    expect(link.className).toContain('tap');
    expect(link.querySelectorAll('svg')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('external: plain anchor, new tab, hint, ext glyph (never via the provider)', async () => {
    const RouterAnchor: LinkComponent = ({ children, ...rest }) => (
      <a {...rest} data-router="">
        {children}
      </a>
    );
    const { container } = render(
      <LinkProvider component={RouterAnchor}>
        <TextLink href="https://dcrajbari.gov.bd" external>
          জেলা প্রশাসন
        </TextLink>
      </LinkProvider>,
    );
    const link = screen.getByRole('link', { name: /জেলা প্রশাসন\s*\(নতুন সাইটে খুলবে\)/ });
    expect(link.hasAttribute('data-router')).toBe(false);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    await expectNoAxeViolations(container);
  });

  it('inline and small variants carry no glyph by default; back leads with one', () => {
    render(
      <>
        <TextLink href="/a" inline>
          ভেতরের লিংক
        </TextLink>
        <TextLink href="/b" small>
          ভুল জানান
        </TextLink>
        <TextLink href="/c" small icon="back">
          আগের ধাপ
        </TextLink>
      </>,
    );
    const inline = screen.getByRole('link', { name: 'ভেতরের লিংক' });
    expect(inline.className).toMatch(/_inline_/);
    expect(inline.className).not.toContain('tap');
    expect(inline.querySelector('svg')).toBeNull();
    expect(screen.getByRole('link', { name: 'ভুল জানান' }).querySelector('svg')).toBeNull();
    const back = screen.getByRole('link', { name: 'আগের ধাপ' });
    expect(back.firstElementChild?.tagName.toLowerCase()).toBe('svg');
  });
});

describe('TextButton', () => {
  it('is a button that looks like a link; disabled swallows clicks', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <>
        <TextButton onClick={onClick}>আবার চেষ্টা করুন</TextButton>
        <TextButton disabled onClick={onClick}>
          মুছে ফেলুন
        </TextButton>
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'আবার চেষ্টা করুন' }));
    expect(onClick).toHaveBeenCalledOnce();
    const off = screen.getByRole('button', { name: 'মুছে ফেলুন' });
    expect(off.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(off);
    expect(onClick).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });
});
