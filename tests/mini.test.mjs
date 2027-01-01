import assert from "node:assert/strict";
import test from "node:test";
import { completedCells } from "../lib/feedback.ts";
import { createGame, enter, hint, isComplete, remainingCounts, undo } from "../lib/game.ts";
import { generator } from "../lib/generator.ts";
import { miniPuzzles } from "../lib/mini-puzzles.ts";
import { bestKey, clearBests } from "../lib/records.ts";
import { levels } from "../lib/sudoku.ts";

// Define the expected geometry independently of the game's coordinate helpers.
const digits = [1, 2, 3, 4, 5, 6];
const rows = digits.map((_, r) => digits.map((_, c) => 6 * r + c));
const columns = digits.map((_, c) => rows.map(row => row[c]));
const boxes = [0, 3, 12, 15, 24, 27].map(start => [0, 1, 2, 6, 7, 8].map(i => start + i));
const groups = [...rows, ...columns, ...boxes];

// Exhaust each simpler technique before trying the next. A complete chain of
// forced moves proves uniqueness, without ever consulting the supplied answer.
function solve(puzzle) {
  const cells = puzzle.slice();
  const candidates = cells.map(n => new Set(n ? [] : digits));
  let level = 0;

  function place(i, n, technique) {
    assert.ok(candidates[i].has(n));
    level = Math.max(level, technique);
    cells[i] = n;
    candidates[i].clear();
  }

  next: while (cells.includes(0)) {
    for (const group of groups) {
      const missing = digits.filter(n => !group.some(i => cells[i] === n));
      const open = group.filter(i => !cells[i]);
      assert.equal(missing.length, open.length);
      if (open.length === 1) {
        place(open[0], missing[0], 0);
        continue next;
      }
      for (const i of open) {
        for (const n of candidates[i]) if (!missing.includes(n)) candidates[i].delete(n);
      }
    }
    // Naked single, then hidden single.
    const single = candidates.findIndex(set => set.size === 1);
    if (single >= 0) {
      place(single, [...candidates[single]][0], 1);
      continue;
    }
    for (const group of groups) {
      for (const n of digits) {
        const spots = group.filter(i => candidates[i].has(n));
        if (spots.length === 1) {
          place(spots[0], n, 2);
          continue next;
        }
      }
    }
    // Locked candidates. If all possible spots in one group also belong to
    // another, the digit cannot occur elsewhere in that second group.
    for (const group of groups) {
      for (const n of digits) {
        const spots = group.filter(i => candidates[i].has(n));
        if (!spots.length) continue;
        for (const other of groups) {
          if (!spots.every(i => other.includes(i))) continue;
          for (const i of other) {
            if (!group.includes(i) && candidates[i].delete(n)) {
              level = 3;
              continue next;
            }
          }
        }
      }
    }
    assert.fail("Puzzle requires guessing or a stronger technique");
  }
  return { cells, difficulty: levels[level] };
}

function check({ puzzle, solution, difficulty }) {
  assert.equal(puzzle.length, 36);
  assert.equal(solution.length, 36);
  // Remaining counts should show all six keys at the start.
  for (const n of digits) assert.ok(puzzle.filter(d => d === n).length < 6);
  for (const group of groups) assert.deepEqual(group.map(i => solution[i]).sort(), digits);
  assert.deepEqual(solve(puzzle), { cells: solution, difficulty });
}

for (const difficulty of levels) {
  test(`Mini ${difficulty} has one solution and requires its advertised technique`, async () => {
    for (const [clues, answer] of miniPuzzles[difficulty]) {
      check({ puzzle: Array.from(clues, Number), solution: Array.from(answer, Number), difficulty });
    }
    const generated = await generator.generate(difficulty, "mini");
    assert.equal(generated.format, "mini");
    assert.equal(generated.difficulty, difficulty);
    check(generated);
    let game = createGame(generated);
    assert.equal(game.cells[game.selected], 0);
    assert.equal(game.notes.length, 36);
    for (const [selected, digit] of game.solution.entries()) {
      game = enter({ ...game, selected }, digit);
    }
    assert.ok(isComplete(game));
    assert.deepEqual(remainingCounts(game), Array(7).fill(0));
  });
}

test("Mini entries and notes respect the digit range and rectangular boxes", async () => {
  const puzzle = await generator.generate("easy", "mini");
  let game = createGame({ ...puzzle, puzzle: Array(36).fill(0) });
  for (const invalid of [7, 8, 9, -1, 0.5]) {
    assert.equal(enter(game, invalid), game);
    assert.equal(enter(game, invalid, true), game);
  }
  const digit = game.solution[15];
  for (const selected of [9, 12, 14, 15, 19, 23, 29]) {
    game = enter({ ...game, selected }, digit, true);
  }
  game = { ...game, selected: 15 };
  const next = enter(game, digit);
  for (const i of [9, 12, 14, 15, 23]) assert.deepEqual(next.notes[i], []);
  for (const i of [19, 29]) assert.deepEqual(next.notes[i], [digit]);
  assert.deepEqual(undo(next), game);
  assert.equal(createGame(next).format, "mini");
});

test("Mini completion feedback uses the six cells in each group", async () => {
  const source = await generator.generate("hard", "mini");
  for (const group of [rows[4], columns[5], boxes[5]]) {
    const puzzle = source.solution.map((n, i) => group.includes(i) && i !== 29 ? n : 0);
    const game = { ...createGame({ ...source, puzzle }), selected: 29 };
    assert.deepEqual(completedCells(hint(game)), new Set(group));
  }
});

test("Classic keeps its original records and clearing records covers both formats", () => {
  const keys = new Set(["sudoku.v1"]);
  for (const level of levels) {
    assert.equal(bestKey(level, "classic"), `sudoku.best.${level}`);
    keys.add(bestKey(level, "classic"));
    keys.add(bestKey(level, "mini"));
  }
  assert.equal(keys.size, 9);
  clearBests({ removeItem: key => keys.delete(key) });
  assert.deepEqual([...keys], ["sudoku.v1"]);
});
