import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { installDialogShim } from '../testing/dialog.ts';
import { Dialog } from './index.ts';

beforeAll(installDialogShim);
afterEach(cleanup);

function Harness({
  dismissible = true,
  onClose,
  headingFocus = false,
}: {
  dismissible?: boolean;
  onClose?: () => void;
  headingFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const close = () => {
    onClose?.();
    setOpen(false);
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        খুলুন
      </button>
      <Dialog
        open={open}
        onClose={close}
        dismissible={dismissible}
        aria-labelledby="dlg-title"
        initialFocus={headingFocus ? heading : undefined}
      >
        <div data-testid="panel">
          <h2 id="dlg-title" tabIndex={-1} ref={heading}>
            শিরোনাম
          </h2>
          <button type="button">প্রথম</button>
          <button type="button" onClick={close}>
            বন্ধ
          </button>
        </div>
      </Dialog>
    </>
  );
}

describe('Dialog', () => {
  it('opens modal, labelled, focus on the first control; closes back to the opener', async () => {
    const { container } = render(<Harness />);
    const opener = screen.getByRole('button', { name: 'খুলুন' });
    opener.focus();
    fireEvent.click(opener);
    const dlg = screen.getByRole('dialog', { name: 'শিরোনাম' });
    expect(dlg.hasAttribute('open')).toBe(true);
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(dlg.dataset.shimModal).toBe('true');
    expect(dlg.dataset.state).toBe('open');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'প্রথম' }));
    await expectNoAxeViolations(container);

    fireEvent.click(screen.getByRole('button', { name: 'বন্ধ' }));
    expect(dlg.dataset.state).toBe('exit');
    await waitFor(() => expect(dlg.hasAttribute('open')).toBe(false));
    expect(document.activeElement).toBe(opener);
  });

  it('initialFocus wins (sheets focus their heading)', () => {
    render(<Harness headingFocus />);
    fireEvent.click(screen.getByRole('button', { name: 'খুলুন' }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'শিরোনাম' }));
  });

  it('Esc closes a dismissible dialog through onClose', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'খুলুন' }));
    const dlg = screen.getByRole('dialog');
    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
    await waitFor(() => expect(dlg.hasAttribute('open')).toBe(false));
  });

  it('a tap outside the panel closes; a tap inside does not', () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'খুলুন' }));
    const dlg = screen.getByRole('dialog');
    fireEvent.pointerDown(screen.getByTestId('panel'));
    fireEvent.click(screen.getByTestId('panel'));
    expect(onClose).not.toHaveBeenCalled();
    // A drag from inside that ends outside is not a tap outside.
    fireEvent.pointerDown(screen.getByTestId('panel'));
    fireEvent.click(dlg);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(dlg);
    fireEvent.click(dlg);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('not dismissible: Esc and outside taps do nothing; a forced close reopens', () => {
    const onClose = vi.fn();
    render(<Harness dismissible={false} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'খুলুন' }));
    const dlg = screen.getByRole<HTMLDialogElement>('dialog');
    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });
    fireEvent.pointerDown(dlg);
    fireEvent.click(dlg);
    expect(onClose).not.toHaveBeenCalled();
    expect(dlg.open).toBe(true);
    act(() => dlg.close());
    expect(dlg.open).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
