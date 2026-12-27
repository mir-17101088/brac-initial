import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { installDialogShim } from '../testing/dialog.ts';
import { ConfirmSheet, SessionExpiredSheet } from './index.ts';

beforeAll(installDialogShim);
afterEach(cleanup);

function Reject({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        বাতিল
      </button>
      <ConfirmSheet
        open={open}
        onClose={() => setOpen(false)}
        title="এই প্রস্তাবটি বাতিল করবেন?"
        body={<p>প্রস্তাবকারী কারণসহ একটি বার্তা পাবেন।</p>}
        confirmLabel="বাতিল করুন"
        onConfirm={onConfirm}
      />
    </>
  );
}

describe('ConfirmSheet', () => {
  it('modal, named by the question; primary first; focus starts on ফিরে যান', async () => {
    const onConfirm = vi.fn();
    const { container } = render(<Reject onConfirm={onConfirm} />);
    const opener = screen.getByRole('button', { name: 'বাতিল' });
    opener.focus();
    fireEvent.click(opener);
    const dlg = screen.getByRole('dialog', { name: 'এই প্রস্তাবটি বাতিল করবেন?' });
    const buttons = Array.from(dlg.querySelectorAll('button')).map((b) => b.textContent);
    expect(buttons).toEqual(['বাতিল করুন', 'ফিরে যান']);
    const back = screen.getByRole('button', { name: 'ফিরে যান' });
    expect(document.activeElement).toBe(back);
    await expectNoAxeViolations(container);

    fireEvent.click(screen.getByRole('button', { name: 'বাতিল করুন' }));
    expect(onConfirm).toHaveBeenCalledOnce();

    fireEvent.click(back);
    await waitFor(() => expect(dlg.hasAttribute('open')).toBe(false));
    expect(document.activeElement).toBe(opener);
  });
});

describe('SessionExpiredSheet', () => {
  it('not dismissible; draft copy; closes itself when open turns false', async () => {
    const onSignIn = vi.fn();
    const { container, rerender } = render(
      <SessionExpiredSheet open hasDraft onSignIn={onSignIn} />,
    );
    const dlg = screen.getByRole<HTMLDialogElement>('dialog', { name: 'আপনার সেশন শেষ হয়েছে' });
    expect(screen.getByText('আপনার লেখা সংরক্ষিত আছে।')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('heading'));
    await expectNoAxeViolations(container);

    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });
    fireEvent.pointerDown(dlg);
    fireEvent.click(dlg);
    act(() => dlg.close());
    expect(dlg.open).toBe(true);
    expect(dlg.dataset.state).toBe('open');

    fireEvent.click(screen.getByRole('button', { name: 'আবার সাইন ইন করুন' }));
    expect(onSignIn).toHaveBeenCalledOnce();

    rerender(<SessionExpiredSheet open={false} onSignIn={onSignIn} />);
    await waitFor(() => expect(dlg.open).toBe(false));
  });

  it('without a draft: you will come back here', () => {
    render(<SessionExpiredSheet open onSignIn={() => undefined} />);
    expect(screen.getByText('আবার সাইন ইন করলে এই জায়গাতেই ফিরে আসবেন।')).toBeTruthy();
  });
});
