import { expect, test } from 'vitest';
import { dashOrder } from './dash.ts';
import { average, verdict } from './far.ts';

test('the 60-second game asks big districts first', () => {
  const list = Array.from({ length: 64 }, (_, i) => ({ id: String(i), size: 64 - i }));
  const order = dashOrder(list, () => 0.5);
  expect(new Set(order).size).toBe(64);
  expect(order.slice(0, 28).every((id) => Number(id) < 28)).toBe(true);
  expect(order.slice(50).every((id) => Number(id) >= 50)).toBe(true);
});

test('a guess within a tenth counts as close; otherwise it says how far off, and which way', () => {
  expect(verdict(200, 185)).toBe('রাস্তায় ~২০০ কিমি। একদম কাছাকাছি!');
  expect(verdict(200, 160)).toBe('রাস্তায় ~২০০ কিমি। আপনি ৪০ কিমি কম বলেছেন।');
  expect(verdict(200, 260)).toBe('রাস্তায় ~২০০ কিমি। আপনি ৬০ কিমি বেশি বলেছেন।');
  expect(average([10, 20, 33])).toBe(21);
});
