import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as sanitize from '../../lib/sanitize/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { RichText } from './index.ts';

afterEach(cleanup);

const MEDIA = 'https://media.example.org';

describe('RichText', () => {
  it('renders an empty busy block, then the cleaned HTML', async () => {
    const html =
      '<h3>পদ্মার চরে একদিন</h3><p onclick="alert(1)">সকালে <a href="https://www.brac.net/">ব্র্যাক</a> ' +
      'কর্মীরা <a href="javascript:alert(1)">নৌকায়</a> রওনা দিলেন।</p><script>alert(1)</script>' +
      `<figure><img src="${MEDIA}/blog/a.webp" alt="চরের পথে নৌকা" width="800" height="533">` +
      '<figcaption>ছবি: ব্র্যাক</figcaption></figure><img src="https://evil.example/x.webp">' +
      '<ol><li>এক</li><li>দুই</li></ol>';
    const { container } = render(<RichText html={html} mediaOrigin={MEDIA} lang="bn" />);
    const root = container.firstElementChild!;
    expect(root.getAttribute('aria-busy')).toBe('true');
    expect(root.innerHTML).toBe('');

    await screen.findByRole('heading', { level: 3, name: 'পদ্মার চরে একদিন' });
    expect(root.hasAttribute('aria-busy')).toBe(false);
    expect(root.className).toMatch(/_rich_/);
    expect(root.querySelector('script')).toBeNull();
    expect(root.querySelector('[onclick]')).toBeNull();
    expect(screen.getByRole('link', { name: 'ব্র্যাক' }).getAttribute('rel')).toBe(
      'noopener noreferrer',
    );
    expect(screen.queryByRole('link', { name: 'নৌকায়' })).toBeNull();
    expect(root.textContent).toContain('নৌকায় রওনা');
    const imgs = screen.getAllByRole('img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]?.getAttribute('loading')).toBe('lazy');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    await expectNoAxeViolations(container);
  });

  it('re-cleans when the HTML changes and never shows the stale body meanwhile', async () => {
    const { container, rerender } = render(<RichText html="<p>প্রথম</p>" mediaOrigin={MEDIA} />);
    await screen.findByText('প্রথম');
    rerender(<RichText html="<p>দ্বিতীয়</p>" mediaOrigin={MEDIA} />);
    expect(screen.queryByText('প্রথম')).toBeNull();
    expect(container.firstElementChild?.getAttribute('aria-busy')).toBe('true');
    await screen.findByText('দ্বিতীয়');
  });

  it('falls back to escaped plain text if the sanitiser cannot load', async () => {
    vi.spyOn(sanitize, 'sanitizeRich').mockRejectedValue(new Error('chunk failed'));
    const { container } = render(
      <RichText
        html={
          '<p>অফলাইন <img src=x onerror="alert(1)"> লেখা</p><script>alert(1)</script><p>দুই</p>'
        }
        mediaOrigin={MEDIA}
      />,
    );
    await waitFor(() =>
      expect(Array.from(container.querySelectorAll('p')).map((p) => p.textContent)).toEqual([
        'অফলাইন লেখা',
        'দুই',
      ]),
    );
    expect(container.querySelector('img')).toBeNull();
  });
});
