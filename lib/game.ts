import { grids, type Format, type SudokuPuzzle } from './sudoku.ts';

export const mistakeLimit = 3;
export const hintLimit = 3;

interface Position {
  cells: number[];
  notes: number[][];
}

export interface Game extends SudokuPuzzle, Position {
  resultExcluded?: boolean;
  mistakeCount: number;
  hintsLeft: number;
  selected: number;
  history: (Position & { selected: number })[];
}

export function createGame({ puzzle, solution, difficulty, format = "classic" }: SudokuPuzzle): Game {
  const { size } = grids[format];
  const center = (size - 1) / 2;
  const open = puzzle.flatMap((digit, i) => (digit ? [] : [i]));
  const distance = (i: number) =>
    Math.abs((i % size) - center) + Math.abs(Math.floor(i / size) - center);
  return {
    format,
    puzzle,
    solution,
    difficulty,
    mistakeCount: 0,
    hintsLeft: hintLimit,
    cells: puzzle,
    notes: Array.from({ length: puzzle.length }, () => []),
    selected: open.sort((a, b) => distance(a) - distance(b))[0],
    history: []
  };
}

export function related(a: number, b: number, format: Format = "classic") {
  return grids[format].groups[a].some(group => group.includes(b));
}

export function hasLost(game: Game) {
  return game.mistakeCount >= mistakeLimit;
}

export function isComplete(game: Game) {
  return game.cells.every((n, i) => n === game.solution[i]);
}

export function remainingCounts({ cells, solution, format }: Game): number[] {
  const counts = Array(grids[format].size + 1).fill(0);
  solution.forEach((digit, i) => {
    if (cells[i] !== digit) counts[digit]++;
  });
  return counts;
}

export function enter(game: Game, digit: number, pencil = false): Game {
  const { cells, notes, selected, history, puzzle, solution } = game;
  if (!Number.isInteger(digit) || digit < 0 || digit > grids[game.format].size) return game;
  if (puzzle[selected] || hasLost(game) || isComplete(game)) return game;
  const mark = pencil && digit !== 0;
  if (mark && cells[selected]) return game;
  if (!mark && cells[selected] === digit && !notes[selected].length)
    return game;

  const nextCells = cells.slice();
  const nextNotes = notes.slice();
  if (mark) {
    const current = notes[selected];
    nextNotes[selected] = current.includes(digit)
      ? current.filter(n => n !== digit)
      : [...current, digit].sort();
  } else {
    nextCells[selected] = digit;
    nextNotes[selected] = [];
    if (digit === solution[selected]) {
      notes.forEach((marks, i) => {
        if (i !== selected && related(i, selected, game.format) && marks.includes(digit)) {
          nextNotes[i] = marks.filter(n => n !== digit);
        }
      });
    }
  }

  return {
    ...game,
    mistakeCount: game.mistakeCount + Number(!mark && digit !== 0 && digit !== solution[selected]),
    cells: nextCells,
    notes: nextNotes,
    history: [...history.slice(-99), { cells, notes, selected }]
  };
}

export function undo(game: Game): Game {
  if (hasLost(game)) return game;
  const previous = game.history.at(-1);
  return previous
    ? { ...game, ...previous, history: game.history.slice(0, -1) }
    : game;
}

export function hint(game: Game): Game {
  if (hasLost(game) || game.hintsLeft <= 0) return game;
  const isOpen = (i: number) => game.cells[i] !== game.solution[i];
  const selected = isOpen(game.selected)
    ? game.selected
    : game.cells.findIndex((_, i) => isOpen(i));
  if (selected < 0) return game;
  const next = enter({ ...game, selected }, game.solution[selected]);
  return { ...next, hintsLeft: game.hintsLeft - 1 };
}

export interface Statistics {
  played: number;
  wins: number;
  winningSeconds: number;
}

export const emptyStatistics: Statistics = { played: 0, wins: 0, winningSeconds: 0 };

export function readStatistics(value?: Statistics): Statistics {
  if (!value) return emptyStatistics;
  const { played, wins, winningSeconds } = value;
  return [played, wins, winningSeconds].every(n => Number.isSafeInteger(n) && n >= 0)
    && wins <= played && (wins > 0 || winningSeconds === 0)
    ? value
    : emptyStatistics;
}

// A finished board normally contributes its result on every reload.
export function resetBoardResult(game: Game): Game {
  return hasLost(game) || isComplete(game) ? { ...game, resultExcluded: true } : game;
}

export function includeResult(previous: Statistics, game: Game, seconds: number): Statistics {
  if (game.resultExcluded) return previous;
  if (hasLost(game)) return { ...previous, played: previous.played + 1 };
  if (!isComplete(game)) return previous;
  return {
    played: previous.played + 1,
    wins: previous.wins + 1,
    winningSeconds: previous.winningSeconds + seconds,
  };
}

export type StatisticsByFormat = Record<Format, Statistics>;

export function readFormatStatistics(saved?: Statistics | StatisticsByFormat): StatisticsByFormat {
  // Older saves have a single total with no format breakdown.
  if (saved && typeof saved === "object" && !("played" in saved)) {
    return { classic: readStatistics(saved.classic), mini: readStatistics(saved.mini) };
  }
  return { classic: readStatistics(saved), mini: emptyStatistics };
}

export function includeFormatResult(previous: StatisticsByFormat, game: Game, seconds: number): StatisticsByFormat {
  const current = previous[game.format];
  const updated = includeResult(current, game, seconds);
  return current === updated ? previous : { ...previous, [game.format]: updated };
}

// Sum the raw counts so win rates and average times use the right denominators.
export function combinedStatistics({ classic, mini }: StatisticsByFormat): Statistics {
  return {
    played: classic.played + mini.played,
    wins: classic.wins + mini.wins,
    winningSeconds: classic.winningSeconds + mini.winningSeconds,
  };
}
