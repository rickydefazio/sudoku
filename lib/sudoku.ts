export type Difficulty = "easy" | "medium" | "hard" | "expert";
export const levels: Difficulty[] = ["easy", "medium", "hard", "expert"];

export const formats = ["classic", "mini"] as const;
export type Format = typeof formats[number];

function grid(boxRows: number, boxColumns: number) {
  const size = boxRows * boxColumns;
  const digits = Array.from({ length: size }, (_, i) => i + 1);
  const rows = digits.map(() => [] as number[]);
  const columns = digits.map(() => [] as number[]);
  const boxes = digits.map(() => [] as number[]);
  // Share these groups across highlighting, pencil marks and completion feedback.
  const groups = Array.from({ length: size * size }, (_, i) => {
    const row = Math.floor(i / size);
    const column = i % size;
    const box = Math.floor(row / boxRows) * (size / boxColumns) + Math.floor(column / boxColumns);
    const units = [rows[row], columns[column], boxes[box]];
    for (const unit of units) unit.push(i);
    return units;
  });
  return { size, boxRows, boxColumns, digits, groups };
}

export const grids = { classic: grid(3, 3), mini: grid(2, 3) };

export interface PuzzleOptions {
  format: Format;
  difficulty: Difficulty;
}

export interface SudokuPuzzle extends PuzzleOptions {
  /** Row-major cells. Zero indicates an empty square. */
  puzzle: number[];
  solution: number[];
}

export interface SudokuGenerator {
  generate(difficulty: Difficulty, format?: Format): Promise<SudokuPuzzle>;
}
