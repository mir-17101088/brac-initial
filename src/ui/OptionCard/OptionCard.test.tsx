import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Stepper } from '../Stepper/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { OptionCardGroup, type Option, type RadioRegistration } from './index.ts';

const NBSP = String.fromCharCode(160);

afterEach(cleanup);

type Kind = 'error' | 'update' | 'new';
const OPTIONS: ReadonlyArray<Option<Kind>> = [
  { value: 'error', label: 'ভুল/অসংগতি রিপোর্ট করুন' },
  { value: 'update', label: 'আপডেটের প্রস্তাব দিন', hint: 'যেমন নতুন ফোন নম্বর' },
  { value: 'new', label: 'নতুন তথ্য যোগ করুন', disabled: true },
];

function Controlled() {
  const [v, setV] = useState<Kind | undefined>(undefined);
  return (
    <OptionCardGroup<Kind>
      legend="মতামতের ধরন"
      required
      options={OPTIONS}
      value={v}
      onChange={setV}
    />
  );
}

describe('OptionCardGroup', () => {
  it('a fieldset of real radios sharing one name, legend with the required marker', async () => {
    const { container } = render(<Controlled />);
    const group = screen.getByRole('group', { name: /মতামতের ধরন/ });
    expect(group.tagName).toBe('FIELDSET');
    expect(group.querySelector('legend')?.textContent).toBe(`মতামতের ধরন${NBSP}* আবশ্যক`);
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    const names = new Set(radios.map((r) => r.getAttribute('name')));
    expect(names.size).toBe(1);
    expect(screen.getByRole('radio', { name: /আপডেটের প্রস্তাব দিন/ })).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it('controlled: clicking a card selects it', async () => {
    const { container } = render(<Controlled />);
    const update = screen.getByRole<HTMLInputElement>('radio', { name: /আপডেটের/ });
    fireEvent.click(update);
    expect(update.checked).toBe(true);
    const error = screen.getByRole<HTMLInputElement>('radio', { name: /ভুল/ });
    fireEvent.click(error);
    expect(error.checked).toBe(true);
    expect(update.checked).toBe(false);
    await expectNoAxeViolations(container);
  });

  it('disabled option is a disabled radio', () => {
    render(<Controlled />);
    const off = screen.getByRole<HTMLInputElement>('radio', { name: /নতুন তথ্য/ });
    expect(off.disabled).toBe(true);
    expect(off.closest('label')?.className).not.toContain('tap');
  });

  it('uncontrolled with a default, and the optional marker', () => {
    render(<OptionCardGroup<Kind> legend="ধরন" options={OPTIONS} defaultValue="update" />);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /আপডেটের/ }).checked).toBe(true);
    expect(screen.getByRole('group').querySelector('legend')?.textContent).toBe('ধরন ঐচ্ছিক');
  });

  it('React Hook Form registration: name and handlers on every radio', () => {
    const reg: RadioRegistration = {
      name: 'kind',
      onChange: vi.fn(),
      onBlur: vi.fn(),
      ref: vi.fn(),
    };
    const onChange = vi.fn();
    render(
      <OptionCardGroup<Kind>
        legend="ধরন"
        options={OPTIONS}
        registration={reg}
        onChange={onChange}
      />,
    );
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    expect(radios.every((r) => r.name === 'kind')).toBe(true);
    expect(reg.ref).toHaveBeenCalledTimes(3);
    fireEvent.click(radios[0]!);
    expect(reg.onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith('error');
  });

  it('error above the options: aria-invalid and the message in describedby; first id', async () => {
    const { container } = render(
      <OptionCardGroup<Kind>
        id="kind"
        legend="মতামতের ধরন"
        hint="একটি বেছে নিন"
        options={OPTIONS}
        error="একটি ধরন বেছে নিন"
      />,
    );
    const radios = screen.getAllByRole('radio');
    expect(radios[0]?.id).toBe('kind');
    for (const r of radios) {
      expect(r.getAttribute('aria-invalid')).toBe('true');
      const ids = (r.getAttribute('aria-describedby') ?? '').split(' ');
      const text = ids.map((i) => document.getElementById(i)?.textContent).join('|');
      expect(text).toBe('একটি বেছে নিন|একটি ধরন বেছে নিন');
    }
    await expectNoAxeViolations(container);
  });

  it('field cards and the stepper in the `before` slot', async () => {
    const { container } = render(
      <OptionCardGroup<Kind>
        legend="মতামতের ধরন"
        legendSize="title"
        before={<Stepper step={1} total={3} field="you" />}
        options={OPTIONS}
        field="you"
      />,
    );
    const fieldset = screen.getByRole('group');
    expect(fieldset.firstElementChild?.textContent).toContain('ধাপ ১ / ৩');
    expect(screen.getAllByRole('radio')[0]?.closest('label')?.className).toMatch(/_fYou_/);
    await expectNoAxeViolations(container);
  });
});
