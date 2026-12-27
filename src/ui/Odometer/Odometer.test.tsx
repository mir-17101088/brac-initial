import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { Odometer } from './index.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.className = '';
  window.sessionStorage.clear();
});

/** Element.animate for jsdom: records the calls. */
function stubAnimate() {
  const calls: Array<{ keyframes: Keyframe[]; opts: KeyframeAnimationOptions }> = [];
  const proto = HTMLElement.prototype as unknown as { animate?: unknown };
  const had = 'animate' in proto;
  proto.animate = function (keyframes: Keyframe[], opts: KeyframeAnimationOptions) {
    calls.push({ keyframes, opts });
    return { cancel() {} };
  };
  return {
    calls,
    restore() {
      if (!had) delete proto.animate;
    },
  };
}

describe('Odometer', () => {
  it('real value as vh text; aria-hidden columns per digit at -k×1.1em', async () => {
    const { container } = render(<Odometer text="৩৫টি" />);
    const root = container.firstElementChild!;
    expect(root.querySelector('.vh')?.textContent).toBe('৩৫টি');
    const rolling = root.querySelector('[aria-hidden="true"]')!;
    const cols = rolling.querySelectorAll<HTMLElement>('[data-k]');
    expect(cols).toHaveLength(2);
    expect(cols[0]?.style.transform).toBe('translateY(-3.3em)');
    expect(cols[1]?.style.transform).toBe('translateY(-5.5em)');
    expect(cols[0]?.textContent).toBe('০১২৩৪৫৬৭৮৯');
    // the window's hidden final digit sets its width
    expect(cols[0]?.previousElementSibling?.textContent).toBe('৩');
    expect(rolling.textContent).toContain('টি');
    await expectNoAxeViolations(container);
  });

  it('Latin digits roll in a Latin column; separators stay still', () => {
    const { container } = render(<Odometer text="1,129" />);
    const cols = container.querySelectorAll<HTMLElement>('[data-k]');
    expect(cols).toHaveLength(4);
    expect(cols[0]?.textContent).toBe('0123456789');
    expect(cols[3]?.style.transform).toBe('translateY(-9.9em)');
  });

  it('rolls on first view (700ms enter, +60ms per digit) and once per session key', () => {
    const anim = stubAnimate();
    try {
      const first = render(<Odometer text="৩৫টি" sessionKey="district:46" />);
      expect(anim.calls).toHaveLength(2);
      expect(anim.calls[0]?.keyframes[0]).toEqual({ transform: 'translateY(0)' });
      expect(anim.calls[1]?.keyframes[1]).toEqual({ transform: 'translateY(-5.5em)' });
      expect(anim.calls[0]?.opts.duration).toBe(700);
      expect(anim.calls[1]?.opts.delay).toBe(60);
      expect(window.sessionStorage.getItem('bd.odo.district:46')).toBe('1');
      first.unmount();
      render(<Odometer text="৩৫টি" sessionKey="district:46" />);
      expect(anim.calls).toHaveLength(2); // seen this session: at rest
    } finally {
      anim.restore();
    }
  });

  it('reduced motion: the value at rest, no roll', () => {
    const anim = stubAnimate();
    try {
      document.documentElement.className = 'rm';
      const { container } = render(<Odometer text="৩৫টি" />);
      expect(anim.calls).toHaveLength(0);
      expect(container.querySelectorAll('[data-k]')).toHaveLength(2);
    } finally {
      anim.restore();
    }
  });

  it('Lite: plain text, no columns rendered', async () => {
    document.documentElement.className = 'lite';
    const { container } = render(<Odometer text="৩৫টি" />);
    expect(container.querySelector('[data-k]')).toBeNull();
    expect(container.textContent).toBe('৩৫টি');
    await expectNoAxeViolations(container);
  });
});
