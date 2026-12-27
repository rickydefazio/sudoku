import { beatsBest, clearBests, readBest } from "../lib/records.ts";
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGame,
  enter,
  hasLost,
  hint,
  isComplete,
  related,
  remainingCounts,
  undo
} from '../lib/game.ts';
import { generator } from '../lib/generator.ts';
import { levels } from '../lib/sudoku.ts';

test('remaining counts ignore notes and mistakes and follow hints, edits and undo', async () => {
  const puzzle = await generator.generate('easy');
  const clues = puzzle.solution.slice();
  const digit = clues[40];
  const other = clues[41];
  clues[40] = clues[41] = 0;
  const game = createGame({ ...puzzle, puzzle: clues });
  const counts = remainingCounts(game);
  assert.equal(counts[digit], 1);
  assert.equal(counts[other], 1);
  assert.deepEqual(remainingCounts(enter(game, digit, true)), counts);
  assert.deepEqual(remainingCounts(enter(game, other)), counts);
  const filled = enter(game, digit);
  assert.equal(remainingCounts(filled)[digit], 0);
  assert.deepEqual(remainingCounts(undo(filled)), counts);
  assert.deepEqual(remainingCounts(enter(filled, 0)), counts);
  assert.deepEqual(remainingCounts(enter(filled, other)), counts);
  assert.deepEqual(remainingCounts(hint(filled)), Array(10).fill(0));
});

test('three hints per game, with no refunds on undo', async () => {
  const puzzle = await generator.generate('easy');
  let game = createGame(puzzle);
  assert.equal(game.hintsLeft, 3);
  for (const left of [2, 1, 0]) {
    game = hint(game);
    assert.equal(game.hintsLeft, left);
    assert.equal(game.cells[game.selected], game.solution[game.selected]);
  }
  assert.equal(hint(game), game);
  const undone = undo(game);
  assert.equal(undone.hintsLeft, 0);
  assert.equal(hint(undone), undone);
  assert.equal(createGame(puzzle).hintsLeft, 3);
});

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
    for (const [selected, digit] of puzzle.solution.entries()) {
      game = enter({ ...game, selected }, digit);
    }
    assert.ok(isComplete(game));
    assert.equal(hint(game), game);
    assert.equal(enter(game, 0), game);
  });
}

test('clues are protected, incorrect entries can be corrected, erased and undone', async () => {
  const game = createGame(await generator.generate('easy'));
  const clue = { ...game, selected: game.cells.findIndex(Boolean) };
  assert.equal(enter(clue, 0), clue);
  assert.equal(enter(clue, 1, true), clue);
  const i = game.selected;
  const wrong = enter(game, (game.solution[i] % 9) + 1);
  assert.notEqual(wrong.cells[i], game.solution[i]);
  const corrected = hint(wrong);
  assert.equal(corrected.cells[i], game.solution[i]);
  assert.equal(enter(corrected, 0).cells[i], 0);
  assert.deepEqual(undo(corrected), { ...wrong, hintsLeft: 2 });
  assert.deepEqual(undo(wrong), { ...game, mistakeCount: 1 });
});

test('notes toggle, auto-clear only on related squares, and return on undo', async () => {
  const puzzle = await generator.generate('medium');
  const game = createGame({ ...puzzle, puzzle: Array(81).fill(0) });
  const n = game.solution[40];
  const marked = enter(game, n, true);
  assert.deepEqual(enter(marked, n, true).notes[40], []);
  let position = marked;
  for (const selected of [0, 4, 30, 36])
    position = enter({ ...position, selected }, n, true);
  position = { ...position, selected: 40 };
  const updated = enter(position, n);
  assert.deepEqual(updated.notes[0], [n]);
  for (const i of [4, 30, 36, 40]) assert.deepEqual(updated.notes[i], []);
  assert.deepEqual(undo(updated), position);
});

test('the third wrong answer ends the game until a fresh attempt starts', async () => {
  const puzzle = await generator.generate('easy');
  const game = createGame(puzzle);
  const correct = game.solution[game.selected];
  const wrong = (correct % 9) + 1;
  const marked = enter(game, wrong, true);
  assert.equal(marked.mistakeCount, 0);
  const first = enter(marked, wrong);
  assert.equal(first.mistakeCount, 1);
  assert.equal(enter(first, wrong), first);
  assert.equal(hint(first).mistakeCount, 1);
  const second = enter(enter(first, 0), wrong);
  assert.equal(second.mistakeCount, 2);
  assert.equal(hasLost(second), false);
  assert.equal(enter(second, correct).mistakeCount, 2);
  const lost = enter(second, (wrong % 9) + 1);
  assert.equal(lost.mistakeCount, 3);
  assert.ok(hasLost(lost));
  assert.equal(isComplete(lost), false);
  assert.equal(enter(lost, correct), lost);
  assert.equal(enter(lost, 0), lost);
  assert.equal(undo(lost), lost);
  assert.equal(hint(lost), lost);
  assert.deepEqual(createGame(lost), game);
});

test('reset clears every difficulty’s best without removing the saved game', () => {
  const saved = new Map([['sudoku.v1', 'game']]);
  for (const level of levels) saved.set(`sudoku.best.${level}`, '90');
  clearBests({ removeItem: key => saved.delete(key) });
  assert.deepEqual([...saved], [['sudoku.v1', 'game']]);
});

test('personal bests require a first finish or a strictly faster time', () => {
  assert.equal(beatsBest(180, undefined), true);
  assert.equal(beatsBest(179, 180), true);
  assert.equal(beatsBest(180, 180), false);
  assert.equal(beatsBest(181, 180), false);
  assert.equal(beatsBest(1, 0), false);
});

test('missing and invalid records do not prevent a first best', () => {
  for (const value of [null, '', '-1', '1.5', 'bad', 'Infinity', '9007199254740992']) {
    assert.equal(readBest(value), undefined);
  }
  assert.equal(readBest('0'), 0);
  assert.equal(readBest('356'), 356);
});
