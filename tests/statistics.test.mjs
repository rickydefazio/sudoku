import assert from 'node:assert/strict';
import test from 'node:test';
import {
  combinedStatistics, createGame, emptyStatistics, hint, includeFormatResult, includeResult,
  mistakeLimit, readFormatStatistics, readStatistics, resetBoardResult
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

test('legacy totals migrate once to Classic and malformed totals are isolated by format', () => {
  const classic = { played: 8, wins: 6, winningSeconds: 1260 };
  const mini = { played: 2, wins: 1, winningSeconds: 42 };
  const migrated = readFormatStatistics(classic);
  assert.deepEqual(migrated, { classic, mini: emptyStatistics });
  assert.deepEqual(readFormatStatistics(JSON.parse(JSON.stringify(migrated))), migrated);
  assert.deepEqual(readFormatStatistics({ classic, mini }), { classic, mini });
  assert.deepEqual(readFormatStatistics({ classic: { ...classic, wins: 9 }, mini }),
    { classic: emptyStatistics, mini });
  assert.deepEqual(readFormatStatistics({ classic, mini: { ...mini, played: -1 } }), migrated);
  assert.deepEqual(combinedStatistics(readFormatStatistics()), emptyStatistics);
});

test('All combines counts and winning time, including a saved Mini board only once', () => {
  const classic = { played: 8, wins: 6, winningSeconds: 1260 };
  const previous = readFormatStatistics(classic);
  const solution = Array(36).fill(1);
  const game = createGame({ format: 'mini', difficulty: 'easy', puzzle: [0, ...solution.slice(1)], solution });
  assert.equal(includeFormatResult(previous, game, 12), previous);
  const win = hint(game);
  const totals = includeFormatResult(previous, win, 42);
  assert.deepEqual(totals, { classic, mini: { played: 1, wins: 1, winningSeconds: 42 } });
  assert.deepEqual(combinedStatistics(totals), { played: 9, wins: 7, winningSeconds: 1302 });

  const saved = JSON.parse(JSON.stringify({ previous, win }));
  assert.deepEqual(includeFormatResult(readFormatStatistics(saved.previous), saved.win, 42), totals);
  const loss = { ...createGame(game), mistakeCount: mistakeLimit };
  const afterLoss = includeFormatResult(totals, loss, 90);
  assert.deepEqual(afterLoss.mini, { played: 2, wins: 1, winningSeconds: 42 });
  assert.deepEqual(combinedStatistics(afterLoss), { played: 10, wins: 7, winningSeconds: 1302 });
  assert.equal(afterLoss.classic, classic);

  const reset = readFormatStatistics();
  assert.equal(includeFormatResult(reset, resetBoardResult(win), 42), reset);
  assert.equal(includeFormatResult(reset, resetBoardResult(loss), 90), reset);
  assert.deepEqual(includeFormatResult(reset, hint(createGame(loss)), 42).mini, totals.mini);
});
