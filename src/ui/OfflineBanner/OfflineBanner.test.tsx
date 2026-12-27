import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { OFFLINE_OUT_MS, OfflineBanner } from './index.ts';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('OfflineBanner', () => {
  it('an always-mounted status slot; offline shows the glyph and the text', async () => {
    const { container, rerender } = render(<OfflineBanner offline={false} />);
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    rerender(<OfflineBanner offline />);
    expect(status.textContent).toBe('আপনি অফলাইনে আছেন · সংরক্ষিত তথ্য দেখাচ্ছে');
    expect(status.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it('back online: fades out (160ms), then leaves', () => {
    vi.useFakeTimers();
    const { rerender } = render(<OfflineBanner offline />);
    const status = screen.getByRole('status');
    rerender(<OfflineBanner offline={false} />);
    expect(status.firstElementChild?.className).toMatch(/out/);
    act(() => {
      vi.advanceTimersByTime(OFFLINE_OUT_MS);
    });
    expect(status.textContent).toBe('');
  });

  it('offline again during the fade keeps the banner', () => {
    vi.useFakeTimers();
    const { rerender } = render(<OfflineBanner offline />);
    rerender(<OfflineBanner offline={false} />);
    rerender(<OfflineBanner offline />);
    act(() => {
      vi.advanceTimersByTime(OFFLINE_OUT_MS);
    });
    const status = screen.getByRole('status');
    expect(status.textContent).toContain('আপনি অফলাইনে আছেন');
    expect(status.firstElementChild?.className).not.toMatch(/out/);
  });
});
