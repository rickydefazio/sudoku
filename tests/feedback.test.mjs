import assert from "node:assert/strict";
import test from "node:test";
import { completedCells, moveSound, soundDefaults, soundPreferences } from "../lib/feedback.ts";
import { createGame, enter, hint, undo } from "../lib/game.ts";
import { playSound, silence } from "../lib/sound.ts";

const solution = Array.from({ length: 81 }, (_, i) =>
  (i % 9 + Math.floor(i / 9) * 3 + Math.floor(i / 27)) % 9 + 1,
);

function board(open = solution.map((_, i) => i)) {
  const puzzle = solution.map((n, i) => open.includes(i) ? 0 : n);
  return createGame({ difficulty: "easy", puzzle, solution });
}

test("sound defaults to full volume and preserves saved levels and mute", () => {
  assert.deepEqual(soundPreferences(), { sound: true, volume: 100 });
  assert.deepEqual(soundPreferences({ timer: false }), soundDefaults);
  assert.deepEqual(soundPreferences({ sound: false }), { sound: false, volume: 100 });
  assert.deepEqual(soundPreferences({ volume: 35 }), { sound: true, volume: 35 });
  for (const volume of [0, 38, 100]) {
    const saved = { sound: false, volume };
    assert.deepEqual(soundPreferences(JSON.parse(JSON.stringify(saved))), saved);
  }
  for (const volume of [null, -1, 101, NaN, "40", 3.5]) {
    assert.deepEqual(soundPreferences({ sound: "false", volume }), soundDefaults);
  }
});

test("selection, entries, notes, erasing and undo only sound on real changes", () => {
  const game = board();
  const digit = solution[game.selected];
  const mark = enter(game, digit, true);
  const filled = enter(game, digit);
  assert.equal(moveSound(game, { ...game }, "select", 0), undefined);
  assert.equal(moveSound(game, { ...game, selected: 0 }, "select", 0), "select");
  assert.equal(moveSound(game, mark, "note", 0), "note");
  assert.equal(moveSound(mark, enter(mark, digit, true), "note", 0), "note");
  assert.equal(moveSound(mark, enter(mark, 0), "erase", 0), "brush");
  assert.equal(moveSound(game, filled, "entry", 0), "correct");
  assert.equal(moveSound(filled, undo(filled), "undo", 0), "brush");
  assert.equal(moveSound(filled, enter(filled, digit), "entry", 0), undefined);
  assert.equal(moveSound(filled, enter(filled, digit, true), "note", 0), undefined);
  assert.equal(moveSound(game, enter(game, 0), "erase", 0), undefined);
  assert.equal(moveSound(game, undo(game), "undo", 0), undefined);
  assert.equal(moveSound(game, hint(game), "hint", 0), "hint");
});

test("a final mistake replaces incorrect-entry feedback", () => {
  let game = board();
  const wrong = solution[game.selected] % 9 + 1;
  for (const expected of ["incorrect", "incorrect", "loss"]) {
    const next = enter(game, wrong);
    assert.equal(moveSound(game, next, "entry", 0), expected);
    game = enter(next, 0);
  }
});

test("one reward for completing a row, column, box or several, including by hint", () => {
  for (const open of [[40, 31, 4], [40, 39, 36], [40, 4, 36], [40, 80]]) {
    const game = board(open);
    assert.equal(moveSound(game, enter(game, solution[40]), "entry", 0), "group");
    assert.equal(moveSound(game, hint(game), "hint", 0), "group");
  }
  const game = { ...board([40, 80]), selected: 0 };
  assert.equal(moveSound(game, hint(game), "hint", 0), "group");
});

test("highlight only correct groups through the move, counting overlaps once", () => {
  const row = [36, 37, 38, 39, 40, 41, 42, 43, 44];
  const column = [4, 13, 22, 31, 40, 49, 58, 67, 76];
  const box = [30, 31, 32, 39, 40, 41, 48, 49, 50];
  for (const [open, expected] of [
    [[40, 31, 4], row],
    [[40, 39, 36], column],
    [[40, 4, 36], box],
    [[40, 80], [...row, ...column, ...box]],
  ]) {
    const game = board(open);
    assert.deepEqual(completedCells(enter(game, solution[40])), new Set(expected));
    assert.deepEqual(completedCells(hint(game)), new Set(expected));
  }
});

test("a full group containing an error earns no reward", () => {
  const game = board([40, 41, 4]);
  const wrong = enter({ ...game, selected: 41 }, solution[40]);
  const before = { ...wrong, selected: 40 };
  assert.equal(moveSound(before, enter(before, solution[40]), "entry", 0), "correct");
});

test("one melody takes priority over the last groups, hint and entry", () => {
  const game = board([40]);
  assert.equal(moveSound(game, hint(game), "hint", 60), "record");
  const solved = enter(game, solution[40]);
  assert.equal(moveSound(game, solved, "entry", 60, 61), "record");
  assert.equal(moveSound(game, solved, "entry", 60, 60), "win");
  assert.equal(moveSound(game, solved, "entry", 60, 59), "win");
  assert.equal(moveSound(solved, hint(solved), "hint", 60), undefined);
});

test("muted or hidden moves never open audio, and interrupted playback cannot queue up", async () => {
  let contexts = 0, resumes = 0, outputs = 0;
  let resume;
  const original = { document: globalThis.document, AudioContext: globalThis.AudioContext };
  globalThis.document = { hidden: true };
  globalThis.AudioContext = class {
    state = "suspended";
    constructor() { contexts++; }
    async resume() {
      if (++resumes === 1) throw new Error("blocked");
      await new Promise(resolve => { resume = resolve; });
      this.state = "running";
    }
    createGain() { outputs++; throw new Error("no device"); }
  };
  try {
    await playSound("correct", soundDefaults);
    globalThis.document.hidden = false;
    await playSound("correct", { ...soundDefaults, sound: false });
    await playSound("correct", { ...soundDefaults, volume: 0 });
    assert.equal(contexts, 0);
    await playSound("correct", soundDefaults);
    const pending = playSound("win", soundDefaults);
    silence();
    resume();
    await pending;
    assert.equal(outputs, 0);
    await playSound("toggle", soundDefaults);
    assert.equal(outputs, 1);
    assert.equal(contexts, 1);
    assert.equal(resumes, 2);
  } finally {
    silence();
    Object.assign(globalThis, original);
  }
});
