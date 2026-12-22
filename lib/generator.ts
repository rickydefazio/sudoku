import { getSudoku } from "sudoku-gen";
import type { SudokuGenerator } from "./sudoku";

function digits(board: string) {
  return Array.from(board, (digit) => (digit === "-" ? 0 : Number(digit)));
}

export const generator: SudokuGenerator = {
  async generate(difficulty) {
    const result = getSudoku(difficulty);
    return {
      puzzle: digits(result.puzzle),
      solution: digits(result.solution),
      difficulty,
    };
  },
};
