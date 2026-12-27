import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { LinkProvider, type LinkComponent } from '../TextLink/index.ts';
import { Button } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

describe('Button', () => {
  it('is a type=button button that runs onClick', async () => {
    const onClick = vi.fn();
    const { container } = render(<Button onClick={onClick}>জেলা দেখুন</Button>);
    const btn = screen.getByRole('button', { name: 'জেলা দেখুন' });
    expect(btn.getAttribute('type')).toBe('button');
    expect(btn.className).toMatch(/_primary_/);
    expect(btn.className).toContain('tap');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });

  it('secondary, full width and the header size', () => {
    render(
      <Button variant="secondary" full size="header" icon="arrow-r">
        আরও
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'আরও' });
    expect(btn.className).toMatch(/_secondary_/);
    expect(btn.className).toMatch(/_full_/);
    expect(btn.className).toMatch(/_header_/);
    expect(btn.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('disabled stays focusable, is aria-disabled and swallows clicks', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <Button disabled onClick={onClick}>
        পাঠান
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'পাঠান' });
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    expect(btn.hasAttribute('disabled')).toBe(false);
    expect(btn.className).not.toContain('tap');
    btn.focus();
    expect(document.activeElement).toBe(btn);
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it('loading: aria-busy, the progressive label, a spinner, no clicks', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <Button loading onClick={onClick}>
        পাঠান
      </Button>,
    );
    const btn = screen.getByRole('button', { name: /পাঠানো হচ্ছে…/ });
    expect(btn.getAttribute('aria-busy')).toBe('true');
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it('loading label follows the UI language', async () => {
    await act(() => setLang('en'));
    render(<Button loading>Send</Button>);
    expect(screen.getByRole('button', { name: /Sending…/ })).toBeTruthy();
  });

  it('with href renders a link; external opens a new tab with the hint', async () => {
    const { container } = render(
      <>
        <Button href="/d/rajbari">জেলা দেখুন</Button>
        <Button href="https://brac.net" external>
          ব্র্যাক
        </Button>
      </>,
    );
    const inApp = screen.getByRole('link', { name: 'জেলা দেখুন' });
    expect(inApp.getAttribute('href')).toBe('/d/rajbari');
    expect(inApp.hasAttribute('target')).toBe(false);
    const ext = screen.getByRole('link', { name: /^ব্র্যাক\s*\(নতুন সাইটে খুলবে\)$/ });
    expect(ext.getAttribute('target')).toBe('_blank');
    expect(ext.getAttribute('rel')).toBe('noopener noreferrer');
    await expectNoAxeViolations(container);
  });

  it('in-app links go through the LinkProvider; disabled links swallow clicks', () => {
    const seen = vi.fn();
    const RouterAnchor: LinkComponent = ({ href, children, ...rest }) => {
      seen(href);
      return (
        <a {...rest} href={href} data-router="">
          {children}
        </a>
      );
    };
    const onClick = vi.fn();
    render(
      <LinkProvider component={RouterAnchor}>
        <Button href="/map" disabled onClick={onClick}>
          মানচিত্র
        </Button>
      </LinkProvider>,
    );
    const link = screen.getByRole('link', { name: 'মানচিত্র' });
    expect(link.hasAttribute('data-router')).toBe(true);
    expect(seen).toHaveBeenCalledWith('/map');
    expect(link.getAttribute('aria-disabled')).toBe('true');
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('on a chapter field takes the field classes', () => {
    render(<Button field="you">পরের ধাপ</Button>);
    const btn = screen.getByRole('button', { name: 'পরের ধাপ' });
    expect(btn.className).toMatch(/_onField_/);
    expect(btn.className).toMatch(/_fYou_/);
  });
});
