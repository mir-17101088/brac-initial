import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { SegmentedControl } from './index.ts';

afterEach(cleanup);

type Theme = 'system' | 'light' | 'dark';

function ThemeControl({ start = 'system' as Theme }) {
  const [v, setV] = useState<Theme>(start);
  return (
    <SegmentedControl<Theme>
      label="থিম"
      value={v}
      onChange={setV}
      options={[
        { value: 'system', label: 'সিস্টেম' },
        { value: 'light', label: 'হালকা' },
        { value: 'dark', label: 'গাঢ়' },
      ]}
    />
  );
}

const radios = () => screen.getAllByRole('radio');
const checked = () => radios().find((r) => r.getAttribute('aria-checked') === 'true');

describe('SegmentedControl', () => {
  it('a named radiogroup; one checked radio is the only tab stop', async () => {
    const { container } = render(<ThemeControl start="light" />);
    expect(screen.getByRole('radiogroup', { name: 'থিম' })).toBeTruthy();
    expect(radios().map((r) => r.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
    expect(checked()?.textContent).toBe('হালকা');
    expect(checked()?.className).toMatch(/_on_/);
    await expectNoAxeViolations(container);
  });

  it('arrows move focus and select, wrapping; Home and End jump', () => {
    render(<ThemeControl />);
    const [sys, light, dark] = radios();
    sys?.focus();
    fireEvent.keyDown(sys!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(light);
    expect(checked()).toBe(light);
    expect(light?.getAttribute('tabindex')).toBe('0');

    fireEvent.keyDown(light!, { key: 'ArrowDown' });
    expect(checked()).toBe(dark);
    fireEvent.keyDown(dark!, { key: 'ArrowRight' }); // wraps
    expect(checked()).toBe(sys);
    expect(document.activeElement).toBe(sys);
    fireEvent.keyDown(sys!, { key: 'ArrowLeft' }); // wraps back
    expect(checked()).toBe(dark);
    fireEvent.keyDown(dark!, { key: 'ArrowUp' });
    expect(checked()).toBe(light);

    fireEvent.keyDown(light!, { key: 'Home' });
    expect(checked()).toBe(sys);
    expect(document.activeElement).toBe(sys);
    fireEvent.keyDown(sys!, { key: 'End' });
    expect(checked()).toBe(dark);
    expect(document.activeElement).toBe(dark);
  });

  it('other keys do nothing; click selects', () => {
    render(<ThemeControl />);
    const [sys, , dark] = radios();
    fireEvent.keyDown(sys!, { key: 'a' });
    expect(checked()).toBe(sys);
    fireEvent.click(dark!);
    expect(checked()).toBe(dark);
  });

  it('marks a Latin option with lang', () => {
    render(
      <SegmentedControl
        label="ভাষা"
        value="bn"
        onChange={() => undefined}
        options={[
          { value: 'bn', label: 'বাংলা' },
          { value: 'en', label: 'English', lang: 'en' },
        ]}
      />,
    );
    expect(screen.getByRole('radio', { name: 'English' }).getAttribute('lang')).toBe('en');
  });
});
