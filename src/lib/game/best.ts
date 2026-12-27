// Personal bests of the two short games. They stay on this phone and never enter the weekly list.
const KEY = 'bd.game.best';
/** `dash`: districts found in 60 seconds. `far`: average km off over five roads (lower is better). */
export interface Best {
  dash?: number;
  far?: number;
}

export function readBest(): Best {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Best;
    return {
      ...(typeof v.dash === 'number' ? { dash: v.dash } : {}),
      ...(typeof v.far === 'number' ? { far: v.far } : {}),
    };
  } catch {
    return {};
  }
}

/** Keeps the score if it beats the old one; says whether it did. */
export function keepBest(game: keyof Best, score: number): boolean {
  const best = readBest();
  const old = best[game];
  if (old !== undefined && (game === 'dash' ? score <= old : score >= old)) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...best, [game]: score }));
  } catch {
    // Private mode: the score is still shown, just not kept.
  }
  return true;
}
