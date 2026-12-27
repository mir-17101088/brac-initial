import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { ChapterOpener } from './index.ts';

const INDEX = [
  { label: 'মানচিত্রে দেখি : ব্র্যাক অফিস ও প্রতিষ্ঠান', href: '#map' },
  { label: 'ব্র্যাক কর্মসূচি, প্রকল্প ও প্রতিবেদন', href: '#programmes' },
  { label: 'স্যার ফজলে হাসান আবেদ মূল্যবোধ পুরস্কার বিজয়ী', href: '#award' },
];

/** A one-shot IO stub the test can fire. */
let fire: (() => void) | undefined;
class FakeIO {
  constructor(private cb: IntersectionObserverCallback) {
    fire = () => this.cb([{ isIntersecting: true } as IntersectionObserverEntry], this as never);
  }
  observe() {}
  disconnect() {}
}

beforeEach(() => {
  fire = undefined;
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.className = '';
  await act(() => setLang('bn'));
});

describe('ChapterOpener', () => {
  it('a section named by its h2 (hidden chapter prefix), numeral box, anchor index', async () => {
    const { container } = render(
      <ChapterOpener chapter="brac" number={2} title="ব্র্যাক এই জেলায়" id="ch2" index={INDEX}>
        <p>অধ্যায়ের লেখা</p>
      </ChapterOpener>,
    );
    const section = screen.getByRole('region', { name: 'অধ্যায় ২: ব্র্যাক এই জেলায়' });
    expect(section.id).toBe('ch2');
    const h2 = screen.getByRole('heading', { level: 2 });
    expect(h2.id).toBe('ch2-title');
    expect(h2.getAttribute('tabindex')).toBe('-1');
    const box = container.querySelector('[aria-hidden="true"]');
    expect(box?.textContent).toBe('২');
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['#map', '#programmes', '#award']);
    expect(links[0]?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('অধ্যায়ের লেখা')).toBeTruthy();
    expect(container.querySelector('[data-door]')).toBeNull(); // in view at mount: at rest
    expect(container.querySelector('div')?.className).toMatch(/_fBrac_/);
    await expectNoAxeViolations(container);
  });

  it('no index list when the chapter has no sections listed', () => {
    const { container } = render(
      <ChapterOpener chapter="visit" number={3} title="যাওয়ার আগে" id="ch4" />,
    );
    expect(container.querySelector('ul')).toBeNull();
  });

  it('below the fold: armed, then opens on first entry', () => {
    vi.stubGlobal('IntersectionObserver', FakeIO);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 5000,
    } as DOMRect);
    const { container } = render(
      <ChapterOpener chapter="context" number={3} title="প্রেক্ষাপট" id="ch3" index={INDEX} />,
    );
    const door = container.querySelector('section > div')!;
    expect(door.getAttribute('data-door')).toBe('armed');
    act(() => fire?.());
    expect(door.getAttribute('data-door')).toBe('open');
  });

  it('reduced motion arms a fade only; Lite never arms', () => {
    vi.stubGlobal('IntersectionObserver', FakeIO);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 5000,
    } as DOMRect);
    document.documentElement.className = 'rm';
    const { container, unmount } = render(
      <ChapterOpener chapter="you" number={5} title="আপনার অংশ" id="ch5" />,
    );
    expect(container.querySelector('section > div')?.getAttribute('data-door')).toBe('armed-rm');
    unmount();
    document.documentElement.className = 'lite';
    const lite = render(<ChapterOpener chapter="you" number={5} title="আপনার অংশ" id="ch5" />);
    expect(lite.container.querySelector('[data-door]')).toBeNull();
  });

  it('English prefix and Latin numeral', async () => {
    await act(() => setLang('en'));
    render(<ChapterOpener chapter="district" number={1} title="The district" id="ch1" />);
    expect(screen.getByRole('region', { name: 'Chapter 1: The district' })).toBeTruthy();
  });
});
