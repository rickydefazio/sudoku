import { formats, levels, type Difficulty, type Format } from "./sudoku.ts";

// Keep existing Classic storage keys so older records remain available.
export const bestKey = (difficulty: Difficulty, format: Format) =>
  format === "classic" ? `sudoku.best.${difficulty}` as const : `sudoku.best.${format}.${difficulty}` as const;

export type BestTimes = Partial<Record<ReturnType<typeof bestKey>, number>>;

export const bestKeys = formats.flatMap(format => levels.map(level => bestKey(level, format)));

export function clearBests(storage: Pick<Storage, "removeItem">) {
  for (const key of bestKeys) storage.removeItem(key);
}

export function readBest(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) ? seconds : undefined;
}

export function beatsBest(seconds: number, best: number | undefined) {
  return Number.isSafeInteger(seconds) && seconds >= 0 && (best === undefined || seconds < best);
}
