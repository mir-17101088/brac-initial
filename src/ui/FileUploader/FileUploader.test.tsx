import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { FileUploader, UploadItem } from './index.ts';

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  await act(() => setLang('bn'));
});

const fileInput = (c: HTMLElement) => c.querySelector<HTMLInputElement>('input[type="file"]')!;

describe('FileUploader', () => {
  it('a labelled group; the add button opens the hidden input', async () => {
    const onFiles = vi.fn();
    const { container } = render(<FileUploader onFiles={onFiles} />);
    const group = screen.getByRole('group', { name: /মিডিয়া আপলোড \(ছবি\/ফাইল\)/ });
    expect(group.textContent).toContain('ঐচ্ছিক');
    const input = fileInput(container);
    expect(input.className).toContain('vh');
    expect(input.getAttribute('tabindex')).toBe('-1');
    expect(input.multiple).toBe(true);
    expect(input.accept).toContain('image/webp');
    const click = vi.spyOn(input, 'click');
    const add = screen.getByRole('button', { name: /ছবি বা ফাইল যোগ করুন/ });
    fireEvent.click(add);
    expect(click).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });

  it('hands over the picked files and resets the input', () => {
    const onFiles = vi.fn();
    const { container } = render(<FileUploader onFiles={onFiles} />);
    const input = fileInput(container);
    const a = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    const b = new File(['y'], 'b.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [a, b] } });
    expect(onFiles).toHaveBeenCalledWith([a, b]);
    expect(input.value).toBe('');
  });

  it('disabled (limit reached) keeps the picker shut; buttonRef reaches the button', () => {
    const ref = createRef<HTMLButtonElement>();
    const { container } = render(
      <FileUploader onFiles={vi.fn()} disabled buttonRef={ref} hint="৫টি ফাইল যোগ হয়েছে" />,
    );
    const click = vi.spyOn(fileInput(container), 'click');
    const add = screen.getByRole('button', { name: /যোগ করুন/ });
    expect(ref.current).toBe(add);
    expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(document.getElementById(add.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      '৫টি ফাইল যোগ হয়েছে',
    );
    fireEvent.click(add);
    expect(click).not.toHaveBeenCalled();
  });

  it('renders the list only with items; group error', async () => {
    const { container, rerender } = render(<FileUploader onFiles={vi.fn()} />);
    expect(screen.queryByRole('list')).toBeNull();
    rerender(
      <FileUploader onFiles={vi.fn()} error="সর্বোচ্চ ৫টি ফাইল">
        <UploadItem name="IMG_2024_0412.jpg" state="queued" onRemove={vi.fn()} />
      </FileUploader>,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('সর্বোচ্চ ৫টি ফাইল')).toBeTruthy();
    await expectNoAxeViolations(container);
  });
});

describe('UploadItem', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  const list = (node: ReactNode) => render(<ul>{node}</ul>);

  it.each([
    ['queued', 'অপেক্ষায়', 'বাতিল করুন'],
    ['resizing', 'ছোট করা হচ্ছে…', 'বাতিল করুন'],
    ['uploading', 'আপলোড হচ্ছে ৪৫%', 'বাতিল করুন'],
    ['done', 'আপলোড হয়েছে · ১.২ MB', 'সরান'],
  ] as const)('%s: "%s", close reads "%s"', async (state, text, close) => {
    const { container } = list(
      <UploadItem
        name="IMG_2024_0414.jpg"
        state={state}
        progress={45}
        detail="১.২ MB"
        onRemove={vi.fn()}
      />,
    );
    expect(container.querySelector('.lbl')?.textContent).toBe(text);
    const btn = screen.getByRole('button', { name: close });
    expect(document.getElementById(btn.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'IMG_2024_0414.jpg',
    );
    await expectNoAxeViolations(container);
  });

  it('uploading: a named progressbar with the value, filled by scaleX', () => {
    list(
      <UploadItem name="IMG_2024_0414.jpg" state="uploading" progress={45.4} onRemove={vi.fn()} />,
    );
    const bar = screen.getByRole('progressbar', { name: 'IMG_2024_0414.jpg' });
    expect(bar.getAttribute('aria-valuenow')).toBe('45');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect((bar.firstElementChild as HTMLElement).style.transform).toBe('scaleX(0.45)');
  });

  it('failed: reason, retry and the announced end state', async () => {
    const onRetry = vi.fn();
    const { container } = list(
      <UploadItem
        name="VID_2024_0101.mp4"
        state="failed"
        failure="tooLarge"
        onRetry={onRetry}
        onRemove={vi.fn()}
      />,
    );
    expect(container.querySelector('.lbl')?.textContent).toBe('ফাইলটি ১০ MB-এর বেশি');
    expect(screen.getByRole('status').textContent).toBe('VID_2024_0101.mp4: ফাইলটি ১০ MB-এর বেশি');
    fireEvent.click(screen.getByRole('button', { name: 'আবার চেষ্টা করুন' }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.queryByRole('progressbar')).toBeNull();
    await expectNoAxeViolations(container);
  });

  it('the status region is empty until an end state', () => {
    const { rerender } = list(<UploadItem name="a.jpg" state="uploading" onRemove={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toBe('');
    rerender(
      <ul>
        <UploadItem name="a.jpg" state="done" onRemove={vi.fn()} />
      </ul>,
    );
    expect(screen.getByRole('status').textContent).toBe('a.jpg: আপলোড হয়েছে');
  });

  it('remove fades the row, then calls onRemove once (transitionend or fallback)', () => {
    vi.useFakeTimers();
    const onRemove = vi.fn();
    list(<UploadItem name="a.jpg" state="done" onRemove={onRemove} />);
    const row = screen.getByRole('listitem');
    fireEvent.click(screen.getByRole('button', { name: 'সরান' }));
    expect(row.className).toMatch(/_leaving_/);
    expect(onRemove).not.toHaveBeenCalled();
    fireEvent.transitionEnd(row);
    expect(onRemove).toHaveBeenCalledOnce();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('without transitionend (Lite, hidden tab) the fallback removes it', () => {
    vi.useFakeTimers();
    const onRemove = vi.fn();
    list(<UploadItem name="a.jpg" state="queued" onRemove={onRemove} />);
    fireEvent.click(screen.getByRole('button', { name: 'বাতিল করুন' }));
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('middle ellipsis keeps the extension visible; the full name stays in the text', () => {
    const name = 'IMG_20240412_rajbari_branch_visit_photo.jpg';
    list(<UploadItem name={name} state="done" onRemove={vi.fn()} />);
    const btn = screen.getByRole('button', { name: 'সরান' });
    const nameEl = document.getElementById(btn.getAttribute('aria-describedby') ?? '')!;
    expect(nameEl.textContent).toBe(name);
    expect(nameEl.lastElementChild?.textContent).toBe('hoto.jpg');
  });

  it('thumbnails: image, placeholder, file tile', () => {
    const { container } = list(
      <>
        <UploadItem name="a.jpg" state="done" thumbnail="blob:x" onRemove={vi.fn()} />
        <UploadItem name="b.jpg" state="queued" onRemove={vi.fn()} />
        <UploadItem name="c.pdf" state="queued" kind="file" onRemove={vi.fn()} />
      </>,
    );
    const img = container.querySelector('img');
    expect(img?.getAttribute('alt')).toBe('');
    expect(img?.getAttribute('width')).toBe('48');
    const rows = screen.getAllByRole('listitem');
    expect(rows[1]?.firstElementChild?.className).toMatch(/_placeholder_/);
    expect(rows[2]?.firstElementChild?.querySelector('svg')).not.toBeNull();
  });

  it('English strings', async () => {
    await act(() => setLang('en'));
    list(<UploadItem name="a.jpg" state="uploading" progress={7} onRemove={vi.fn()} />);
    expect(screen.getByText('Uploading 7%')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });
});
