// The 60-second game: which districts come up, and in what order. Big ones first, so that
// everyone gets a start; the small ones wait for the good players.
import type { AtlasDistrict } from '../../api/index.ts';

export const SECONDS = 60;

export type Sized = Pick<AtlasDistrict, 'id'> & { size: number };

function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** 28 big districts, then 22 middling, then 14 small, each group in a random order. */
export function dashOrder(list: readonly Sized[], random: () => number = Math.random): string[] {
  const by = list.slice().sort((a, b) => b.size - a.size);
  return [by.slice(0, 28), by.slice(28, 50), by.slice(50)]
    .flatMap((g) => shuffled(g, random))
    .map((d) => d.id);
}
