import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { LanguageToggle } from './index.ts';

afterEach(cleanup);

describe('LanguageToggle', () => {
  it('বাংলা is current text; English is a button with lang="en"', async () => {
    const onChange = vi.fn();
    const { container } = render(<LanguageToggle lang="bn" onChange={onChange} />);
    const group = screen.getByRole('group', { name: 'ভাষা' });
    const current = group.querySelector('[aria-current="true"]');
    expect(current?.textContent).toBe('বাংলা');
    const en = screen.getByRole('button', { name: 'English' });
    expect(en.getAttribute('lang')).toBe('en');
    fireEvent.click(en);
    expect(onChange).toHaveBeenCalledWith('en');
    await expectNoAxeViolations(container);
  });

  it('with an href the other language is a link with hreflang', async () => {
    const onChange = vi.fn();
    const { container } = render(<LanguageToggle lang="bn" onChange={onChange} href="/en/" />);
    const en = screen.getByRole('link', { name: 'English' });
    expect(en.getAttribute('hreflang')).toBe('en');
    expect(en.getAttribute('lang')).toBe('en');
    expect(en.getAttribute('href')).toBe('/en/');
    await expectNoAxeViolations(container);
  });

  it('in English, English is current and বাংলা carries lang="bn"', () => {
    render(<LanguageToggle lang="en" onChange={() => undefined} />);
    const bn = screen.getByRole('button', { name: 'বাংলা' });
    expect(bn.getAttribute('lang')).toBe('bn');
  });
});
