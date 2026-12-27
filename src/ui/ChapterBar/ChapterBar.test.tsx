import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { ChapterBar, type ChapterBarItem } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

const ALL: ChapterBarItem[] = [
  { key: 'district', label: 'জেলা পরিচিতি', href: '#ch1' },
  { key: 'brac', label: 'ব্র্যাক এই জেলায়', href: '#ch2' },
  { key: 'context', label: 'প্রেক্ষাপট', href: '#ch3' },
  { key: 'visit', label: 'যাওয়ার আগে', href: '#ch4' },
  { key: 'you', label: 'আপনার অংশ', href: '#ch5' },
];

const clipOf = (c: HTMLElement) =>
  c.querySelector('nav > span[aria-hidden="true"] > span') as HTMLElement;

describe('ChapterBar', () => {
  it('five chapters: active item with aria-current, the rest collapsed with numerals', async () => {
    const { container } = render(<ChapterBar chapters={ALL} active={0} />);
    const nav = screen.getByRole('navigation', { name: 'অধ্যায়' });
    expect(nav.querySelector('ol')).toBeTruthy();
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(5);
    expect(links[0]?.getAttribute('aria-current')).toBe('true');
    expect(links[0]?.textContent).toBe('জেলা পরিচিতি');
    const fourth = screen.getByRole('link', { name: 'অধ্যায় ৪: যাওয়ার আগে' });
    expect(fourth.textContent).toContain('৪');
    expect(links.slice(1).every((l) => l.getAttribute('aria-current') === null)).toBe(true);
    expect(clipOf(container).style.transform).toBe('scaleX(0.2)');
    // one indicator, in the active item
    expect(container.querySelectorAll('li > span[aria-hidden="true"]')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('empty chapters dropped: four renumber by position and the route fills by quarters', () => {
    const four = ALL.filter((c) => c.key !== 'context');
    const { container } = render(<ChapterBar chapters={four} active={2} />);
    expect(screen.getByRole('link', { name: 'অধ্যায় ৪: আপনার অংশ' }).textContent).toContain('৪');
    expect(screen.getByRole('link', { current: true }).textContent).toBe('যাওয়ার আগে');
    expect(clipOf(container).style.transform).toBe('scaleX(0.75)');
    expect(clipOf(container).firstElementChild!.children).toHaveLength(4);
  });

  it('one chapter: a single active item, the route full', async () => {
    const { container } = render(<ChapterBar chapters={ALL.slice(0, 1)} active={0} />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(clipOf(container).style.transform).toBe('scaleX(1)');
    await expectNoAxeViolations(container);
  });

  it('no chapters renders nothing; an out-of-range active is clamped', () => {
    const { container, rerender } = render(<ChapterBar chapters={[]} active={0} />);
    expect(container.firstElementChild).toBeNull();
    rerender(<ChapterBar chapters={ALL} active={9} />);
    expect(screen.getByRole('link', { current: true }).textContent).toBe('আপনার অংশ');
  });

  it('a tap calls onSelect, then jumps to the door and focuses its h2', () => {
    const door = document.createElement('section');
    door.id = 'ch3';
    door.innerHTML = '<h2 id="ch3-title">প্রেক্ষাপট</h2>';
    document.body.appendChild(door);
    const onSelect = vi.fn();
    render(<ChapterBar chapters={ALL} active={0} onSelect={onSelect} />);
    const link = screen.getByRole('link', { name: 'অধ্যায় ৩: প্রেক্ষাপট' });
    const notPrevented = fireEvent.click(link);
    expect(onSelect).toHaveBeenCalledWith(2, expect.anything());
    expect(notPrevented).toBe(false); // the bar handled the jump
    expect(document.activeElement?.id).toBe('ch3-title');
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
    door.remove();
  });

  it('onSelect can take over (preventDefault); unknown targets fall through to the href', () => {
    render(
      <ChapterBar
        chapters={ALL}
        active={0}
        onSelect={(_, e) => {
          e.preventDefault();
        }}
      />,
    );
    fireEvent.click(screen.getByRole('link', { name: 'অধ্যায় ২: ব্র্যাক এই জেলায়' }));
    expect(document.activeElement).toBe(document.body);
    cleanup();
    render(<ChapterBar chapters={ALL} active={0} />);
    const notPrevented = fireEvent.click(
      screen.getByRole('link', { name: 'অধ্যায় ৫: আপনার অংশ' }),
    );
    expect(notPrevented).toBe(true); // no #ch5 on the page: the browser follows the href
  });

  it('English labels and Latin numerals', async () => {
    await act(() => setLang('en'));
    render(
      <ChapterBar
        chapters={[
          { key: 'district', label: 'The district', href: '#ch1' },
          { key: 'brac', label: 'BRAC here', href: '#ch2' },
        ]}
        active={0}
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Chapters' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Chapter 2: BRAC here' }).textContent).toContain('2');
  });
});
