import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGame, emptyStatistics, hint, includeResult, mistakeLimit, readStatistics, resetBoardResult
} from '../lib/game.ts';

test('only finished games count and losses do not add time', () => {
  const solution = Array(81).fill(1);
  const puzzle = solution.slice();
  puzzle[40] = 0;
  const game = createGame({ puzzle, solution, difficulty: 'easy' });
  assert.deepEqual(includeResult(emptyStatistics, game, 90), emptyStatistics);
  const loss = { ...game, mistakeCount: mistakeLimit };
  const previous = includeResult(emptyStatistics, loss, 45);
  assert.deepEqual(previous, { played: 1, wins: 0, winningSeconds: 0 });
  const retry = createGame(loss);
  const win = hint(retry);
  const totals = includeResult(previous, win, 120);
  assert.deepEqual(totals, { played: 2, wins: 1, winningSeconds: 120 });
  assert.deepEqual(includeResult(readStatistics(previous), win, 120), totals);
  assert.deepEqual(includeResult(totals, win, 60), { played: 3, wins: 2, winningSeconds: 180 });
});

test('old or malformed statistics start empty', () => {
  assert.deepEqual(readStatistics(), emptyStatistics);
  assert.deepEqual(readStatistics({ played: 1, wins: 2, winningSeconds: 10 }), emptyStatistics);
  assert.deepEqual(readStatistics({ played: 2, wins: 1, winningSeconds: -1 }), emptyStatistics);
});

test('reset excludes finished boards across reloads but counts retries and ongoing games', () => {
  const solution = Array(81).fill(1);
  const game = createGame({ puzzle: [0, ...solution.slice(1)], solution, difficulty: 'easy' });
  assert.equal(resetBoardResult(game), game);
  const win = hint(resetBoardResult(game));
  const totals = { played: 1, wins: 1, winningSeconds: 60 };
  assert.deepEqual(includeResult(emptyStatistics, win, 60), totals);
  for (const board of [win, { ...game, mistakeCount: mistakeLimit }]) {
    const restored = JSON.parse(JSON.stringify(resetBoardResult(board)));
    assert.deepEqual(includeResult(emptyStatistics, restored, 60), emptyStatistics);
    assert.deepEqual(includeResult(emptyStatistics, hint(createGame(restored)), 60), totals);
  }
});
