import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import {
  dismissToast,
  showToast,
  TOAST_ACTION_MS,
  TOAST_MS,
  TOAST_OUT_MS,
  ToastRegion,
  toastText,
  undoLabel,
} from './index.ts';

/** Advance fake time inside act (one timer step per call, so effects flush between). */
function tick(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  act(() => dismissToast());
  cleanup();
  vi.useRealTimers();
});

describe('ToastRegion', () => {
  it('the polite status region is always mounted; a toast swaps its text in', async () => {
    vi.useRealTimers();
    const { container } = render(<ToastRegion />);
    const region = screen.getByRole('status');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toBe('');
    act(() => showToast(toastText('addressCopied')));
    expect(region.textContent).toBe('ঠিকানা কপি হয়েছে');
    await expectNoAxeViolations(container);
  });

  it('leaves after 4s with a 150ms fade', () => {
    render(<ToastRegion />);
    const region = screen.getByRole('status');
    act(() => showToast(toastText('linkCopied')));
    tick(TOAST_MS - 1);
    expect(region.textContent).toBe('লিংক কপি হয়েছে');
    tick(1);
    expect(region.firstElementChild?.className).toMatch(/out/);
    tick(TOAST_OUT_MS);
    expect(region.textContent).toBe('');
  });

  it('one at a time: a new toast replaces the current one and restarts the timer', () => {
    render(<ToastRegion />);
    const region = screen.getByRole('status');
    act(() => showToast(toastText('offline')));
    tick(3000);
    act(() => showToast(toastText('online')));
    expect(region.textContent).toBe('আবার অনলাইনে');
    tick(3000);
    expect(region.textContent).toBe('আবার অনলাইনে');
    tick(1000);
    tick(TOAST_OUT_MS);
    expect(region.textContent).toBe('');
  });

  it('with an action: 8s; the action runs and dismisses the toast', () => {
    const onAction = vi.fn();
    render(<ToastRegion />);
    act(() =>
      showToast({ message: toastText('visited'), action: { label: undoLabel(), onAction } }),
    );
    tick(TOAST_MS + TOAST_OUT_MS);
    const undo = screen.getByRole('button', { name: 'ফিরিয়ে নিন' });
    tick(TOAST_ACTION_MS - TOAST_MS - TOAST_OUT_MS - 1);
    expect(screen.getByRole('status').textContent).toContain('গিয়েছি হিসেবে রাখা হয়েছে');
    fireEvent.click(undo);
    expect(onAction).toHaveBeenCalledOnce();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('the timer pauses while focus is on the toast', () => {
    render(<ToastRegion />);
    act(() =>
      showToast({
        message: toastText('visited'),
        action: { label: undoLabel(), onAction: () => undefined },
      }),
    );
    const undo = screen.getByRole('button', { name: 'ফিরিয়ে নিন' });
    act(() => undo.focus());
    tick(TOAST_ACTION_MS * 2);
    expect(screen.getByRole('status').textContent).toContain('গিয়েছি');
    act(() => undo.blur());
    tick(TOAST_ACTION_MS);
    tick(TOAST_OUT_MS);
    expect(screen.getByRole('status').textContent).toBe('');
  });
});
