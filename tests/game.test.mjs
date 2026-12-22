import test from "node:test";
import assert from "node:assert/strict";
import { generator } from "../lib/generator.ts";
import { levels } from "../lib/sudoku.ts";
import { createGame, enter, hint, isComplete, related, undo } from "../lib/game.ts";

for (const level of levels) {
  test(`${level} has valid clues and a complete solution`, async () => {
    const puzzle = await generator.generate(level);
    assert.equal(puzzle.difficulty, level);
    assert.equal(puzzle.puzzle.length, 81);
    assert.ok(puzzle.puzzle.includes(0));
    assert.equal(puzzle.solution.length, 81);
    for (let i = 0; i < 81; i++) {
      const digit = puzzle.solution[i];
      assert.ok(Number.isInteger(digit) && digit >= 1 && digit <= 9);
      assert.ok(puzzle.puzzle[i] === 0 || puzzle.puzzle[i] === digit);
      for (let j = 0; j < i; j++) {
        if (related(i, j)) assert.notEqual(puzzle.solution[j], digit);
      }
    }
    let game = createGame(puzzle);
    assert.equal(game.cells[game.selected], 0);
    for (let i = 0; i < 81 && !isComplete(game); i++) game = hint(game);
    assert.ok(isComplete(game));
    assert.equal(enter(game, 0), game);
  });
}

test("clues are protected, incorrect entries can be corrected, erased and undone", async () => {
  const game = createGame(await generator.generate("easy"));
  const clue = { ...game, selected: game.cells.findIndex(Boolean) };
  assert.equal(enter(clue, 0), clue);
  assert.equal(enter(clue, 1, true), clue);
  const i = game.selected;
  const wrong = enter(game, (game.solution[i] % 9) + 1);
  assert.notEqual(wrong.cells[i], game.solution[i]);
  const corrected = hint(wrong);
  assert.equal(corrected.cells[i], game.solution[i]);
  assert.equal(enter(corrected, 0).cells[i], 0);
  assert.deepEqual(undo(corrected), wrong);
  assert.deepEqual(undo(wrong), game);
});

test("notes toggle, auto-clear only on related squares, and return on undo", async () => {
  const puzzle = await generator.generate("medium");
  const game = createGame({ ...puzzle, puzzle: Array(81).fill(0) });
  const n = game.solution[40];
  const marked = enter(game, n, true);
  assert.deepEqual(enter(marked, n, true).notes[40], []);
  let position = marked;
  for (const selected of [0, 4, 30, 36]) position = enter({ ...position, selected }, n, true);
  position = { ...position, selected: 40 };
  const updated = enter(position, n);
  assert.deepEqual(updated.notes[0], [n]);
  for (const i of [4, 30, 36, 40]) assert.deepEqual(updated.notes[i], []);
  assert.deepEqual(undo(updated), position);
});
