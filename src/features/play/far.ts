// "How far?": five pairs of district towns, guessed in kilometres by road.
import { bn } from '../../lib/format/index.ts';
import { isPlan, planTrip, type Network, type Plan } from '../../lib/travel/index.ts';

export const ROUNDS = 5;
export const STEP = 10;

export interface Pair {
  from: string;
  to: string;
  plan: Plan;
}

/** A pair with a road of 40 to 420 km between them, towns not used before in this game. */
export function pickPair(
  net: Network,
  used: readonly string[],
  random: () => number = Math.random,
): Pair | null {
  const ids = Object.keys(net.towns).filter((id) => !used.includes(id));
  for (let tries = 0; tries < 40; tries++) {
    const from = ids[Math.floor(random() * ids.length)]!;
    const to = ids[Math.floor(random() * ids.length)]!;
    if (from === to) continue;
    const place = (id: string) => ({ x: net.towns[id]![0], y: net.towns[id]![1], town: id });
    const plan = planTrip(net, 'road', place(from), place(to));
    if (isPlan(plan) && plan.km >= 40 && plan.km <= 420) return { from, to, plan };
  }
  return null;
}

/** "রাস্তায় ~২৩২ কিমি। আপনি ৪০ কিমি কম বলেছেন।" */
export function verdict(km: number, guess: number): string {
  const off = Math.round(guess - km);
  const road = `রাস্তায় ~${bn(km)} কিমি।`;
  if (Math.abs(off) <= km * 0.1) return `${road} একদম কাছাকাছি!`;
  return `${road} আপনি ${bn(Math.abs(off))} কিমি ${off < 0 ? 'কম' : 'বেশি'} বলেছেন।`;
}

export const average = (offs: readonly number[]): number =>
  Math.round(offs.reduce((a, b) => a + b, 0) / (offs.length || 1));
