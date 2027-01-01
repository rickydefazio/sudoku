import { getSudoku } from "sudoku-gen";
import { grids, type Difficulty, type SudokuGenerator } from "./sudoku.ts";
import { miniPuzzles } from "./mini-puzzles.ts";

function digits(board: string) {
  return Array.from(board, (digit) => (digit === "-" ? 0 : Number(digit)));
}

function shuffle(values: number[]) {
  const result = values.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Shuffle whole bands/stacks, then rows/columns within them to preserve each box.
function order(size: number, span: number) {
  const starts = Array.from({ length: size / span }, (_, i) => i * span);
  return shuffle(starts).flatMap(start => shuffle(Array.from({ length: span }, (_, i) => start + i)));
}

function mini(difficulty: Difficulty) {
  const { size, boxRows, boxColumns, digits } = grids.mini;
  const choices = miniPuzzles[difficulty];
  const [clues, answer] = choices[Math.floor(Math.random() * choices.length)];
  const symbols = [0, ...shuffle(digits)];
  const rows = order(size, boxRows);
  const columns = order(size, boxColumns);
  const transform = (board: string) =>
    rows.flatMap(row => columns.map(column => symbols[Number(board[row * size + column])]));
  return { puzzle: transform(clues), solution: transform(answer) };
}

export const generator: SudokuGenerator = {
  async generate(difficulty, format = "classic") {
    if (format === "mini") return { format, difficulty, ...mini(difficulty) };
    const result = getSudoku(difficulty);
    return {
      format,
      puzzle: digits(result.puzzle),
      solution: digits(result.solution),
      difficulty,
    };
  },
};
