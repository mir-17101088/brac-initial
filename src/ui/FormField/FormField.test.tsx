import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../i18n/index.ts';
import { OptionCardGroup } from '../OptionCard/index.ts';
import { expectNoAxeViolations } from '../testing/axe.ts';
import {
  CheckboxField,
  ErrorSummary,
  ReadOnlyList,
  SelectField,
  TextAreaField,
  TextField,
} from './index.ts';

const NBSP = String.fromCharCode(160);

afterEach(async () => {
  cleanup();
  await act(() => setLang('bn'));
});

/** The texts an element's aria-describedby points at, in order. */
function described(el: Element): string[] {
  return (el.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent ?? `#${id} missing`);
}

describe('TextField', () => {
  it('label, marker, hint; aria-required instead of required', async () => {
    const { container } = render(
      <TextField label="নাম" required hint="যেমন জাতীয় পরিচয়পত্রে আছে" autoComplete="name" />,
    );
    const input = screen.getByRole('textbox', { name: /নাম/ });
    expect(input.getAttribute('type')).toBe('text');
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(input.hasAttribute('required')).toBe(false);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    expect(described(input)).toEqual(['যেমন জাতীয় পরিচয়পত্রে আছে']);
    const label = container.querySelector('label');
    expect(label?.textContent).toBe(`নাম${NBSP}* আবশ্যক`);
    expect(label?.querySelector('[aria-hidden="true"]')?.textContent).toBe(`${NBSP}*`);
    // the focus ring sits on the control's box (global .field)
    expect(input.parentElement?.className).toContain('field');
    await expectNoAxeViolations(container);
  });

  it('optional by default; URL gets the Latin keyboard and the https placeholder', async () => {
    const { container } = render(<TextField label="তথ্যসূত্র / লিংক" type="url" />);
    const input = screen.getByRole('textbox', { name: /তথ্যসূত্র/ });
    expect(container.querySelector('label')?.textContent).toBe('তথ্যসূত্র / লিংক ঐচ্ছিক');
    expect(input.getAttribute('type')).toBe('url');
    expect(input.getAttribute('inputmode')).toBe('url');
    expect(input.getAttribute('lang')).toBe('en');
    expect(input.getAttribute('placeholder')).toBe('https://');
    expect(input.hasAttribute('aria-required')).toBe(false);
    await expectNoAxeViolations(container);
  });

  it('error: aria-invalid, 2px class, message after the hint in describedby', async () => {
    const { container } = render(
      <TextField
        id="source"
        label="তথ্যসূত্র / লিংক"
        type="url"
        hint="সরকারি বা ব্র্যাকের পাতা"
        error="সঠিক লিংক দিন, যেমন https://…"
        aria-describedby="extra"
      />,
    );
    const input = screen.getByRole('textbox', { name: /তথ্যসূত্র/ });
    expect(input.id).toBe('source');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.className).toMatch(/_invalid_/);
    expect(input.getAttribute('aria-describedby')?.split(' ').pop()).toBe('extra');
    expect(described(input).slice(0, 2)).toEqual([
      'সরকারি বা ব্র্যাকের পাতা',
      'সঠিক লিংক দিন, যেমন https://…',
    ]);
    await expectNoAxeViolations(container, ['aria-valid-attr-value']); // "extra" isn't rendered
  });

  it('disabled is native; the ref and handlers reach the input (register())', () => {
    const ref = vi.fn();
    const onChange = vi.fn();
    render(<TextField label="পিন" name="pin" ref={ref} onChange={onChange} disabled />);
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: /পিন/ });
    expect(input.disabled).toBe(true);
    expect(input.name).toBe('pin');
    expect(ref).toHaveBeenCalledWith(input);
    fireEvent.change(input, { target: { value: '12' } });
    expect(onChange).toHaveBeenCalled();
  });
});

describe('TextAreaField', () => {
  it('counter counts what is typed; announced only within 100 of the limit', async () => {
    const { container } = render(
      <TextAreaField label="বিস্তারিত তথ্য" required maxChars={2000} hint="কী ভুল, তা লিখুন" />,
    );
    const ta = screen.getByRole<HTMLTextAreaElement>('textbox', { name: /বিস্তারিত তথ্য/ });
    expect(ta.getAttribute('rows')).toBe('5');
    const counter = container.querySelector('p.lbl');
    expect(counter?.querySelector('[aria-hidden="true"]')?.textContent).toBe('০ / ২,০০০');
    const live = counter?.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toBe('');
    expect(counter?.className).not.toMatch(/_near_/);
    await expectNoAxeViolations(container);

    fireEvent.change(ta, { target: { value: 'ক'.repeat(1950) } });
    expect(counter?.querySelector('[aria-hidden="true"]')?.textContent).toBe('১,৯৫০ / ২,০০০');
    expect(live?.textContent).toBe('৫০টি অক্ষর বাকি');
    expect(counter?.className).toMatch(/_near_/);

    fireEvent.change(ta, { target: { value: 'ক'.repeat(2003) } });
    expect(live?.textContent).toBe('৩টি অক্ষর বেশি');
  });

  it('controlled value drives the counter; English digits', async () => {
    await act(() => setLang('en'));
    function C() {
      const [v, setV] = useState('abc');
      return (
        <TextAreaField
          label="Details"
          maxChars={100}
          value={v}
          onChange={(e) => setV(e.target.value)}
        />
      );
    }
    const { container } = render(<C />);
    const counter = container.querySelector('p.lbl');
    expect(counter?.querySelector('[aria-hidden="true"]')?.textContent).toBe('3 / 100');
    expect(counter?.querySelector('[aria-live]')?.textContent).toBe('97 characters left');
    expect(container.querySelector('label')?.textContent).toBe('Details Optional');
  });

  it('no counter without maxChars', () => {
    const { container } = render(<TextAreaField label="নোট" />);
    expect(container.querySelector('[aria-live]')).toBeNull();
  });
});

describe('SelectField', () => {
  it('native select with options, placeholder and the chevron', async () => {
    const { container } = render(
      <SelectField
        label="প্রযোজ্য সেকশন"
        required
        placeholder="বাছাই করুন"
        defaultValue=""
        options={[
          { value: 'map', label: 'মানচিত্রে দেখি' },
          { value: 'other', label: 'অন্যান্য' },
        ]}
      />,
    );
    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: /প্রযোজ্য সেকশন/ });
    expect(select.options).toHaveLength(3);
    expect(select.value).toBe('');
    expect(select.getAttribute('aria-required')).toBe('true');
    expect(select.parentElement?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    fireEvent.change(select, { target: { value: 'other' } });
    expect(select.value).toBe('other');
    await expectNoAxeViolations(container);
  });

  it('error state', async () => {
    const { container } = render(
      <SelectField label="সেকশন" error="এই ঘরটি পূরণ করুন">
        <option value="a">ক</option>
      </SelectField>,
    );
    const select = screen.getByRole('combobox', { name: /সেকশন/ });
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(described(select)).toEqual(['এই ঘরটি পূরণ করুন']);
    await expectNoAxeViolations(container);
  });
});

describe('CheckboxField', () => {
  it('a real checkbox named by its label; hint and error described', async () => {
    const { container } = render(
      <CheckboxField
        label="ছবিতে থাকা মানুষের সম্মতি নেওয়া হয়েছে"
        required
        hint="শিশু বা ঝুঁকিতে থাকা মানুষের ক্ষেত্রে ছদ্মনাম ব্যবহার করুন"
        error="পাঠানোর আগে সম্মতি নিশ্চিত করুন"
      />,
    );
    const box = screen.getByRole<HTMLInputElement>('checkbox', { name: /সম্মতি নেওয়া হয়েছে/ });
    expect(box.getAttribute('aria-required')).toBe('true');
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(described(box)).toEqual([
      'শিশু বা ঝুঁকিতে থাকা মানুষের ক্ষেত্রে ছদ্মনাম ব্যবহার করুন',
      'পাঠানোর আগে সম্মতি নিশ্চিত করুন',
    ]);
    expect(box.closest('label')?.className).toContain('opt');
    fireEvent.click(box);
    expect(box.checked).toBe(true);
    await expectNoAxeViolations(container);
  });

  it('no marker unless `required` is given; disabled', () => {
    const { container } = render(<CheckboxField label="ইমেইলে জানান" disabled />);
    expect(container.querySelector('label')?.textContent).toBe('ইমেইলে জানান');
    expect(screen.getByRole<HTMLInputElement>('checkbox').disabled).toBe(true);
  });
});

describe('ReadOnlyList', () => {
  it('a description list under the lock note', async () => {
    const { container } = render(
      <ReadOnlyList
        items={[
          { term: 'নাম', value: '[নাম]' },
          { term: 'ইমেইল', value: 'name@brac.net', lang: 'en' },
        ]}
      />,
    );
    expect(container.querySelector('p')?.textContent).toBe('ব্র্যাক অ্যাকাউন্ট থেকে');
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['নাম', 'ইমেইল']);
    const dd = screen.getAllByRole('definition');
    expect(dd[1]?.getAttribute('lang')).toBe('en');
    expect(screen.queryByRole('textbox')).toBeNull();
    await expectNoAxeViolations(container);
  });
});

describe('ErrorSummary', () => {
  function Form({ submits }: { submits: number }) {
    return (
      <form noValidate>
        <ErrorSummary
          focusKey={submits}
          errors={[
            { id: 'details', label: 'বিস্তারিত তথ্য', message: 'অন্তত ২০ অক্ষর লিখুন' },
            { id: 'kind', label: 'মতামতের ধরন', message: 'একটি ধরন বেছে নিন' },
          ]}
        />
        <OptionCardGroup
          id="kind"
          legend="মতামতের ধরন"
          options={[
            { value: 'a', label: 'ক' },
            { value: 'b', label: 'খ' },
          ]}
          error="একটি ধরন বেছে নিন"
        />
        <TextAreaField id="details" label="বিস্তারিত তথ্য" error="অন্তত ২০ অক্ষর লিখুন" />
        <button type="submit">পাঠান</button>
      </form>
    );
  }

  it('takes focus, names itself by the heading, lists links to each field', async () => {
    const { container } = render(<Form submits={1} />);
    const summary = screen.getByRole('group', { name: '২টি ঘর ঠিক করুন' });
    expect(document.activeElement).toBe(summary);
    expect(summary.getAttribute('tabindex')).toBe('-1');
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('২টি ঘর ঠিক করুন');
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      'বিস্তারিত তথ্য: অন্তত ২০ অক্ষর লিখুন',
      'মতামতের ধরন: একটি ধরন বেছে নিন',
    ]);
    expect(links[0]?.getAttribute('href')).toBe('#details');
    await expectNoAxeViolations(container);
  });

  it('a link focuses its control (the first radio of a group)', () => {
    render(<Form submits={1} />);
    const [toDetails, toKind] = screen.getAllByRole('link');
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    toDetails!.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: /বিস্তারিত/ }));
    fireEvent.click(toKind!);
    expect(document.activeElement).toBe(screen.getAllByRole('radio')[0]);
  });

  it('refocuses on the next failed submit', () => {
    const { rerender } = render(<Form submits={1} />);
    const summary = screen.getByRole('group', { name: '২টি ঘর ঠিক করুন' });
    screen.getByRole('button', { name: 'পাঠান' }).focus();
    rerender(<Form submits={1} />);
    expect(document.activeElement).not.toBe(summary);
    rerender(<Form submits={2} />);
    expect(document.activeElement).toBe(summary);
  });

  it('one error reads the singular title (English); nothing renders without errors', async () => {
    await act(() => setLang('en'));
    const { container, rerender } = render(
      <ErrorSummary errors={[{ id: 'x', label: 'Details', message: 'Too short' }]} />,
    );
    expect(screen.getByRole('heading').textContent).toBe('Fix 1 field');
    rerender(<ErrorSummary errors={[]} />);
    expect(container.innerHTML).toBe('');
  });
});
