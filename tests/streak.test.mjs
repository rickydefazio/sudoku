import assert from 'node:assert/strict';
import test from 'node:test';
import {
  emptyStreak, getCurrentStreak, localDate, readStreak, recordParticipation
} from '../lib/streak.ts';

test('only the first answer each day advances the streak', () => {
  const first = recordParticipation(emptyStreak, '2026-01-31');
  assert.deepEqual(first, { current: 1, longest: 1, lastPlayed: '2026-01-31' });
  assert.equal(recordParticipation(first, '2026-01-31'), first);
  assert.equal(getCurrentStreak(first, '2026-02-01'), 1);
  assert.deepEqual(recordParticipation(first, '2026-02-01'),
    { current: 2, longest: 2, lastPlayed: '2026-02-01' });
});

test('a missed day expires the displayed streak and preserves the record', () => {
  const saved = { current: 4, longest: 5, lastPlayed: '2026-03-01' };
  assert.equal(getCurrentStreak(saved, '2026-03-03'), 0);
  assert.deepEqual(recordParticipation(saved, '2026-03-03'),
    { current: 1, longest: 5, lastPlayed: '2026-03-03' });
});

test('local evenings and mornings across year, leap day and DST boundaries', () => {
  for (const [start, end] of [
    ['2025-12-31', '2026-01-01'], ['2024-02-28', '2024-02-29'],
    ['2024-02-29', '2024-03-01'], ['2026-03-08', '2026-03-09'],
    ['2026-11-01', '2026-11-02']
  ]) {
    assert.equal(localDate(new Date(start + 'T23:59:00')), start);
    assert.equal(localDate(new Date(end + 'T00:01:00')), end);
    const first = recordParticipation(emptyStreak, start);
    assert.equal(recordParticipation(first, end).current, 2);
  }
});

test('restore validates counts and calendar dates independently of the puzzle', () => {
  const valid = { current: 2, longest: 4, lastPlayed: '2026-02-28' };
  assert.deepEqual(readStreak(valid), valid);
  for (const invalid of [undefined, null, {}, { ...valid, current: -1 },
    { ...valid, longest: 1 }, { ...valid, current: 1.5 },
    { ...valid, lastPlayed: '2026-02-29' }, { ...valid, lastPlayed: '2026-13-01' }]) {
    assert.equal(readStreak(invalid), emptyStreak);
  }
});
