import { levels, type Difficulty } from "./sudoku.ts";

export type BestTimes = Partial<Record<Difficulty, number>>;

export const bestKey = (difficulty: Difficulty) => `sudoku.best.${difficulty}`;

export function clearBests(storage: Pick<Storage, "removeItem">) {
  for (const level of levels) storage.removeItem(bestKey(level));
}

export function readBest(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) ? seconds : undefined;
}

export function beatsBest(seconds: number, best: number | undefined) {
  return Number.isSafeInteger(seconds) && seconds >= 0 && (best === undefined || seconds < best);
}
