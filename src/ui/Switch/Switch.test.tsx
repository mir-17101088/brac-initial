import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { Switch } from './index.ts';

afterEach(cleanup);

function Controlled({ disabled = false }: { disabled?: boolean }) {
  const [on, setOn] = useState(false);
  return (
    <Switch
      label="ডেটা সাশ্রয়"
      meta="ছবি ট্যাপ করলে লোড হবে"
      checked={on}
      onCheckedChange={setOn}
      disabled={disabled}
    />
  );
}

describe('Switch', () => {
  it('role switch, named by the label, described by the meta', async () => {
    const { container } = render(<Controlled />);
    const sw = screen.getByRole('switch', { name: 'ডেটা সাশ্রয়' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    const describedBy = sw.getAttribute('aria-describedby');
    expect(describedBy && document.getElementById(describedBy)?.textContent).toBe(
      'ছবি ট্যাপ করলে লোড হবে',
    );
    await expectNoAxeViolations(container);
  });

  it('toggles on click (Space/Enter are native button activation)', async () => {
    const { container } = render(<Controlled />);
    const sw = screen.getByRole('switch', { name: 'ডেটা সাশ্রয়' });
    fireEvent.click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('true');
    expect(sw.className).toMatch(/_on_/);
    await expectNoAxeViolations(container);
    fireEvent.click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('false');
  });

  it('a native button, so the keyboard reaches it', () => {
    render(<Controlled />);
    const sw = screen.getByRole('switch', { name: 'ডেটা সাশ্রয়' });
    expect(sw.tagName).toBe('BUTTON');
    expect(sw.getAttribute('type')).toBe('button');
  });

  it('disabled: aria-disabled, focusable, does not toggle', () => {
    const change = vi.fn();
    render(<Switch label="উপজেলার নাম" checked={false} onCheckedChange={change} disabled />);
    const sw = screen.getByRole('switch', { name: 'উপজেলার নাম' });
    expect(sw.getAttribute('aria-disabled')).toBe('true');
    sw.focus();
    expect(document.activeElement).toBe(sw);
    fireEvent.click(sw);
    expect(change).not.toHaveBeenCalled();
    expect(sw.getAttribute('aria-checked')).toBe('false');
  });
});
