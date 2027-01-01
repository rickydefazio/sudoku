import { hasLost, isComplete, type Game } from "./game.ts";
import { beatsBest } from "./records.ts";

export const soundDefaults = { sound: true, volume: 100 };

export function soundPreferences(saved?: Partial<typeof soundDefaults>) {
  const volume = saved?.volume;
  return {
    sound: typeof saved?.sound === "boolean" ? saved.sound : soundDefaults.sound,
    volume: typeof volume === "number" && Number.isInteger(volume) && volume >= 0 && volume <= 100
      ? volume
      : soundDefaults.volume,
  };
}

export type Move = "select" | "entry" | "note" | "hint" | "erase" | "undo";

export function completedCells({ selected, cells, solution }: Game) {
  const row = selected - selected % 9;
  const column = selected % 9;
  const box = row - row % 27 + column - column % 3;
  const correct = (i: number) => cells[i] === solution[i];
  const across = [], down = [], square = [];
  for (let i = 0; i < 9; i++) {
    across.push(row + i);
    down.push(column + i * 9);
    square.push(box + Math.floor(i / 3) * 9 + i % 3);
  }
  return new Set([across, down, square].filter(group => group.every(correct)).flat());
}

// Resolve a single cue for a player action, never for a render or a restored board.
export function moveSound(before: Game, after: Game, move: Move, seconds: number, best?: number) {
  if (before === after) return;
  if (move === "select") return before.selected !== after.selected ? "select" : undefined;
  if (move === "erase" || move === "undo") return "brush";
  if (move === "note") return "note";
  if (hasLost(after)) return "loss";
  if (isComplete(after)) return beatsBest(seconds, best) ? "record" : "win";
  if (after.mistakeCount > before.mistakeCount) return "incorrect";
  if (completedCells(after).size) return "group";
  return move === "hint" ? "hint" : "correct";
}

export type Sound = NonNullable<ReturnType<typeof moveSound>> | "toggle" | "preview";
