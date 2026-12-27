import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { LayerChip, LayersButton, PinGlyph } from '../LayerChip/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import { Chip, ChipGroup } from './index.ts';

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

describe('Chip and ChipGroup', () => {
  it('a toggle chip: aria-pressed, count in UI digits, the 44px hit class', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <ChipGroup label="উপজেলা" status="রাজবাড়ী সদরের ১১টি শাখা দেখাচ্ছে">
        <Chip selected count={11} onClick={onClick}>
          রাজবাড়ী সদর
        </Chip>
        <Chip count={4}>পাংশা</Chip>
      </ChipGroup>,
    );
    const group = screen.getByRole('group', { name: 'উপজেলা' });
    expect(group.className).toContain('rail');
    const on = screen.getByRole('button', { name: 'রাজবাড়ী সদর ১১' });
    expect(on.getAttribute('aria-pressed')).toBe('true');
    expect(on.className).toMatch(/_selected_/);
    expect(on.className).toContain('hit');
    expect(screen.getByRole('button', { name: 'পাংশা ৪' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    fireEvent.click(on);
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('status').textContent).toBe('রাজবাড়ী সদরের ১১টি শাখা দেখাচ্ছে');
    await expectNoAxeViolations(container);
  });

  it('counts take Latin digits in English', async () => {
    await act(() => setLang('en'));
    render(<Chip count={11}>Rajbari Sadar</Chip>);
    expect(screen.getByRole('button', { name: 'Rajbari Sadar 11' })).toBeTruthy();
  });

  it('a select chip opens a dialog: haspopup, no aria-pressed, chevron', async () => {
    const { container } = render(<Chip select>সেকশন</Chip>);
    const chip = screen.getByRole('button', { name: 'সেকশন' });
    expect(chip.getAttribute('aria-haspopup')).toBe('dialog');
    expect(chip.hasAttribute('aria-pressed')).toBe(false);
    expect(chip.querySelector('svg')).not.toBeNull();
    await expectNoAxeViolations(container);
  });

  it('disabled chips swallow clicks', () => {
    const onClick = vi.fn();
    render(
      <Chip disabled onClick={onClick}>
        শীঘ্রই
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'শীঘ্রই' });
    expect(chip.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(chip);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('LayerChip and LayersButton', () => {
  it('a layer chip shows the pin shape and toggles', async () => {
    const { container } = render(
      <ChipGroup label="স্তর">
        <LayerChip type="branch" selected>
          শাখা
        </LayerChip>
        <LayerChip type="aarong">আড়ং</LayerChip>
        <LayersButton />
      </ChipGroup>,
    );
    const branch = screen.getByRole('button', { name: 'শাখা' });
    expect(branch.getAttribute('aria-pressed')).toBe('true');
    expect(branch.querySelector('[aria-hidden="true"]')?.className).toMatch(/_branch_/);
    const layers = screen.getByRole('button', { name: 'মানচিত্রের স্তর' });
    expect(layers.getAttribute('aria-haspopup')).toBe('dialog');
    await expectNoAxeViolations(container);
  });

  it('csp falls back to the branch shape', () => {
    const { container } = render(<PinGlyph type="csp" />);
    expect(container.firstElementChild?.className).toMatch(/_branch_/);
  });
});
