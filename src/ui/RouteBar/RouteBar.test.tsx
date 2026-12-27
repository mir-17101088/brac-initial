import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { RouteBar, routeProgress } from './index.ts';

afterEach(cleanup);

describe('routeProgress', () => {
  it('is filled / count, floored at 0.001 and capped at 1', () => {
    expect(routeProgress(1, 5)).toBe(0.2);
    expect(routeProgress(3, 4)).toBe(0.75);
    expect(routeProgress(0, 5)).toBe(0.001);
    expect(routeProgress(9, 5)).toBe(1);
    expect(routeProgress(1, 0)).toBe(0.001);
  });
});

describe('RouteBar', () => {
  it('one segment per chapter; clip scaleX(p), segments counter-scaled 1/p', async () => {
    const { container } = render(
      <RouteBar chapters={['district', 'brac', 'context', 'visit', 'you']} filled={2} />,
    );
    const track = container.firstElementChild as HTMLElement;
    expect(track.getAttribute('aria-hidden')).toBe('true');
    const clip = track.firstElementChild as HTMLElement;
    const inner = clip.firstElementChild as HTMLElement;
    expect(clip.style.transform).toBe('scaleX(0.4)');
    expect(inner.style.transform).toBe('scaleX(2.5)');
    expect(inner.children).toHaveLength(5);
    expect(inner.children[1]?.className).toMatch(/_sBrac_/);
    await expectNoAxeViolations(container);
  });

  it('four chapters keep 1/4 steps (no fixed 20% stops)', () => {
    const { container } = render(
      <RouteBar chapters={['district', 'brac', 'visit', 'you']} filled={4} />,
    );
    const clip = container.firstElementChild!.firstElementChild as HTMLElement;
    expect(clip.style.transform).toBe('scaleX(1)');
    expect(clip.firstElementChild!.children).toHaveLength(4);
    expect(clip.firstElementChild!.children[2]?.className).toMatch(/_sVisit_/);
  });
});
