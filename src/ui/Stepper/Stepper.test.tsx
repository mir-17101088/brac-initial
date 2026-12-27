import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { Stepper, StepperRail, stepLabel } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

const STEPS = ['মতামতের ধরন', 'বিস্তারিত', 'জমা দেওয়ার আগে দেখে নিন'];

describe('Stepper (mobile)', () => {
  it('step 1: label and three hidden bars, no back', async () => {
    const { container } = render(<Stepper step={1} total={3} onBack={vi.fn()} />);
    expect(screen.getByText('ধাপ ১ / ৩')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    const bars = container.querySelector('[aria-hidden="true"]');
    expect(bars?.children).toHaveLength(3);
    expect(Array.from(bars!.children).map((b) => /_barOn_/.test(b.className))).toEqual([
      true,
      false,
      false,
    ]);
    await expectNoAxeViolations(container);
  });

  it('step 2: the back button runs onBack; or a back link', async () => {
    const onBack = vi.fn();
    const { container, rerender } = render(<Stepper step={2} total={3} onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: 'আগের ধাপ' }));
    expect(onBack).toHaveBeenCalledOnce();
    rerender(<Stepper step={2} total={3} backHref="/contribute/1" />);
    expect(screen.getByRole('link', { name: 'আগের ধাপ' }).getAttribute('href')).toBe(
      '/contribute/1',
    );
    await expectNoAxeViolations(container);
  });

  it('on the cyan field takes the field classes', () => {
    const { container } = render(<Stepper step={1} total={3} field="you" />);
    expect(container.firstElementChild?.className).toMatch(/_onField_/);
    expect(container.firstElementChild?.className).toMatch(/_fYou_/);
  });

  it('stepLabel follows the UI language', async () => {
    expect(stepLabel(2, 3)).toBe('ধাপ ২ / ৩');
    await act(() => setLang('en'));
    expect(stepLabel(2, 3)).toBe('Step 2 of 3');
  });
});

describe('StepperRail (desktop)', () => {
  it('done, current and upcoming; aria-current on the current step', async () => {
    const { container } = render(<StepperRail steps={STEPS} current={2} />);
    const list = screen.getByRole('list', { name: 'ধাপসমূহ' });
    expect(list.tagName).toBe('OL');
    const items = screen.getAllByRole('listitem');
    expect(items.map((i) => i.getAttribute('aria-current'))).toEqual([null, 'step', null]);
    expect(items[0]?.textContent).toBe('মতামতের ধরন (সম্পন্ন)');
    expect(items[0]?.querySelector('svg')).not.toBeNull();
    expect(items[1]?.textContent).toBe('২বিস্তারিত');
    expect(items[2]?.textContent).toBe('৩জমা দেওয়ার আগে দেখে নিন');
    // numerals and squares are decorative
    expect(items[1]?.querySelector('[aria-hidden="true"]')?.textContent).toBe('২');
    expect(screen.queryByRole('button')).toBeNull();
    await expectNoAxeViolations(container);
  });

  it('done steps become buttons with onSelect', async () => {
    const onSelect = vi.fn();
    const { container } = render(<StepperRail steps={STEPS} current={3} onSelect={onSelect} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /বিস্তারিত/ }));
    expect(onSelect).toHaveBeenCalledWith(2);
    await expectNoAxeViolations(container);
  });

  it('English', async () => {
    await act(() => setLang('en'));
    render(<StepperRail steps={['Kind', 'Details', 'Review']} current={2} />);
    expect(screen.getByRole('list', { name: 'Steps' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')[0]?.textContent).toBe('Kind (done)');
    expect(screen.getAllByRole('listitem')[2]?.textContent).toBe('3Review');
  });
});
