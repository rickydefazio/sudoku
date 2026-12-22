export type Difficulty = "easy" | "medium" | "hard" | "expert";

export interface SudokuPuzzle {
  /** Row-major cells. Zero indicates an empty square. */
  puzzle: number[];
  solution: number[];
  difficulty: Difficulty;
}

export interface SudokuGenerator {
  generate(difficulty: Difficulty): Promise<SudokuPuzzle>;
}

export const levels: Difficulty[] = ["easy", "medium", "hard", "expert"];
