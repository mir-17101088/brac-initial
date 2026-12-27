import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { installDialogShim } from '../testing/dialog.ts';
import { BottomSheet, releaseSnap, snapHeight } from './index.ts';

beforeAll(installDialogShim);
afterEach(cleanup);

describe('snap maths', () => {
  it('heights: peek 168, half 50vh, full = panel', () => {
    expect(snapHeight('peek', 700, 800)).toBe(168);
    expect(snapHeight('half', 700, 800)).toBe(400);
    expect(snapHeight('full', 700, 800)).toBe(700);
  });

  it('release: nearest snap when slow, one step when flung, null below the lowest', () => {
    const s = ['peek', 'half', 'full'] as const;
    expect(releaseSnap(s, 'peek', 380, 0.1, 700, 800)).toBe('half');
    expect(releaseSnap(s, 'peek', 200, -0.6, 700, 800)).toBe('half');
    expect(releaseSnap(s, 'full', 650, 0.6, 700, 800)).toBe('half');
    expect(releaseSnap(s, 'full', 650, -0.6, 700, 800)).toBe('full');
    expect(releaseSnap(s, 'peek', 150, 0.6, 700, 800)).toBeNull();
  });
});

function MapSheet({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        পিন
      </button>
      <BottomSheet
        open={open}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
        title="মিরপুর শাখা"
      >
        <p>ঠিকানা</p>
      </BottomSheet>
    </>
  );
}

describe('BottomSheet (non-modal)', () => {
  it('a labelled region; focus on the heading; the handle steps the snaps', async () => {
    const { container } = render(<MapSheet />);
    const region = screen.getByRole('region', { name: 'মিরপুর শাখা' });
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'মিরপুর শাখা' }));
    const handle = screen.getByRole('button', { name: 'বিস্তারিত দেখুন' });
    expect(handle.getAttribute('aria-expanded')).toBe('false');
    const body = document.getElementById(handle.getAttribute('aria-controls') ?? '');
    expect(body?.textContent).toBe('ঠিকানা');
    const panel = region.firstElementChild;
    expect(panel?.className).toMatch(/_peek_/);
    fireEvent.click(handle);
    expect(panel?.className).toMatch(/_half_/);
    expect(handle.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(handle);
    expect(panel?.className).toMatch(/_full_/);
    fireEvent.click(handle);
    expect(panel?.className).toMatch(/_peek_/);
    await expectNoAxeViolations(container);
  });

  it('Esc closes it (exit motion, then unmounted)', async () => {
    const onClose = vi.fn();
    render(<MapSheet onClose={onClose} />);
    const region = screen.getByRole('region');
    fireEvent.keyDown(screen.getByRole('heading'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
    expect(region.getAttribute('data-state')).toBe('exit');
    await waitFor(() => expect(screen.queryByRole('region')).toBeNull());
  });
});

function Filters() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        ফিল্টার
      </button>
      <BottomSheet modal open={open} onClose={() => setOpen(false)} title="ফিল্টার" snaps={null}>
        <button type="button">প্রয়োগ করুন</button>
      </BottomSheet>
    </>
  );
}

describe('BottomSheet (modal)', () => {
  it('a modal dialog named by its heading; focus to the heading; Esc returns focus', async () => {
    const { container } = render(<Filters />);
    const opener = screen.getByRole('button', { name: 'ফিল্টার' });
    opener.focus();
    fireEvent.click(opener);
    const dlg = screen.getByRole('dialog', { name: 'ফিল্টার' });
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'ফিল্টার' }));
    // A content-height sheet: no handle.
    expect(screen.queryByRole('button', { name: 'বিস্তারিত দেখুন' })).toBeNull();
    await expectNoAxeViolations(container);
    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });
    await waitFor(() => expect(dlg.hasAttribute('open')).toBe(false));
    expect(document.activeElement).toBe(opener);
  });

  it('a tap above the sheet closes it', async () => {
    render(<Filters />);
    fireEvent.click(screen.getByRole('button', { name: 'ফিল্টার' }));
    const dlg = screen.getByRole('dialog');
    fireEvent.pointerDown(dlg);
    fireEvent.click(dlg);
    expect(dlg.dataset.state).toBe('exit');
    await waitFor(() => expect(dlg.hasAttribute('open')).toBe(false));
  });
});
