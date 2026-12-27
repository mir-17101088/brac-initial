import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { IconButton } from './index.ts';

afterEach(cleanup);

describe('IconButton', () => {
  it('is always named by its label; the glyph is hidden', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <IconButton icon="copy" kind="content" label="ঠিকানা কপি করুন" onClick={onClick} />,
    );
    const btn = screen.getByRole('button', { name: 'ঠিকানা কপি করুন' });
    expect(btn.getAttribute('type')).toBe('button');
    expect(btn.className).toMatch(/_content_/);
    expect(btn.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });

  it('toggle: aria-pressed follows `pressed`', () => {
    const { rerender } = render(
      <IconButton icon="layers" label="স্তর" kind="map" pressed={false} />,
    );
    const btn = screen.getByRole('button', { name: 'স্তর' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.className).toContain('glass-ctl');
    rerender(<IconButton icon="layers" label="স্তর" kind="map" pressed />);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
  });

  it('busy and disabled', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <>
        <IconButton icon="locate" label="আমার অবস্থান" kind="map" busy />
        <IconButton
          icon="plus"
          label="কাছে যান"
          kind="map"
          glass={false}
          disabled
          onClick={onClick}
        />
      </>,
    );
    expect(screen.getByRole('button', { name: 'আমার অবস্থান' }).getAttribute('aria-busy')).toBe(
      'true',
    );
    const zoom = screen.getByRole('button', { name: 'কাছে যান' });
    expect(zoom.getAttribute('aria-disabled')).toBe('true');
    expect(zoom.className).toMatch(/_solid_/);
    fireEvent.click(zoom);
    expect(onClick).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it('as a link, and on a field', async () => {
    const { container } = render(
      <IconButton
        icon="phone"
        kind="call"
        label="৯৯৯ নম্বরে কল করুন"
        href="tel:999"
        field="visit"
      />,
    );
    const link = screen.getByRole('link', { name: '৯৯৯ নম্বরে কল করুন' });
    expect(link.getAttribute('href')).toBe('tel:999');
    expect(link.className).toMatch(/_onField_/);
    expect(link.className).toMatch(/_fVisit_/);
    await expectNoAxeViolations(container);
  });
});
