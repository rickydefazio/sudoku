import { useCallback, useEffect, useRef, useState } from "react";
import { beatsBest, bestKey, bestKeys, clearBests, readBest, type BestTimes } from "../lib/records";
import {
  createGame,
  hasLost,
  hintLimit,
  includeFormatResult,
  isComplete,
  readFormatStatistics,
  resetBoardResult,
  type Game,
  type Statistics,
  type StatisticsByFormat,
} from "../lib/game";
import { moveSound, soundDefaults, soundPreferences, type Move } from "../lib/feedback";
import { playSound, silence } from "../lib/sound";
import { generator } from "../lib/generator";
import { formats, grids, levels, type PuzzleOptions, type SudokuPuzzle } from "../lib/sudoku";
import { emptyStreak, getCurrentStreak, localDate, readStreak, recordParticipation, type Streak } from "../lib/streak";
import { keepScreenAwake } from "../lib/wake-lock";

const saveKey = "sudoku.v1";
const emptyFormatStatistics = readFormatStatistics();

function loadBests() {
  const times: BestTimes = {};
  try {
    for (const key of bestKeys) times[key] = readBest(localStorage.getItem(key));
  } catch {
    // The game can still run in memory when storage is blocked.
  }
  return times;
}

const defaults = {
  bills: false,
  timer: true,
  highlight: true,
  mistakes: true,
  remaining: true,
  keepAwake: false,
  ...soundDefaults,
};
type Preferences = typeof defaults;
interface Save {
  game: Game;
  seconds: number;
  preferences: Preferences;
  // The saved board supplies its own result, even after a reload.
  previousGames?: Statistics | StatisticsByFormat;
  streak?: Streak;
}

function restore(): Save | null {
  try {
    const data: Save = JSON.parse(localStorage.getItem(saveKey) || "null");
    const { game, seconds } = data;
    // Saves from before Mini were always Classic.
    game.format ??= "classic";
    if (!formats.includes(game.format)) return null;
    const length = grids[game.format].size ** 2;
    const validIndex = (i: number) => Number.isInteger(i) && i >= 0 && i < length;
    if (
      !levels.includes(game.difficulty) ||
      !Number.isSafeInteger(seconds) || seconds < 0 ||
      !validIndex(game.selected) ||
      ![game.cells, game.puzzle, game.solution, game.notes].every((a) => Array.isArray(a) && a.length === length) ||
      !game.notes.every(Array.isArray) ||
      !Array.isArray(game.history) ||
      !game.history.every(step => validIndex(step.selected) && step.cells.length === length && step.notes.length === length)
    )
      return null;
    // Older saves may predate either limit.
    game.mistakeCount ??= 0;
    game.hintsLeft ??= hintLimit;
    return data;
  } catch {
    return null;
  }
}

export function useGame(paused: boolean) {
  const [game, setGame] = useState<Game>();
  const [group, setGroup] = useState<Game>();
  const [victory, setVictory] = useState<"win" | "record">();
  const [seconds, setSeconds] = useState(0);
  const [preferences, setPreferences] = useState(defaults);
  const [error, setError] = useState(false);
  const [canSave, setCanSave] = useState(true);
  const [bests, setBests] = useState<BestTimes>({});
  const [previousGames, setPreviousGames] = useState(emptyFormatStatistics);
  const [streak, setStreak] = useState(emptyStreak);
  const [today, setToday] = useState(() => localDate(new Date()));
  const elapsed = useRef(0);
  const lost = !!game && hasLost(game);
  const finished = lost || (!!game && isComplete(game));

  const key = game && bestKey(game.difficulty, game.format);
  const won = finished && !lost && !game?.resultExcluded;
  // Keep the pre-game times for comparison throughout the win screen.
  const previous = won && key ? bests[key] : undefined;
  const record = won && beatsBest(seconds, previous);
  const bestTimes = record && key ? { ...bests, [key]: seconds } : bests;

  useEffect(() => {
    if (!key || !record) return;
    try {
      if (beatsBest(seconds, readBest(localStorage.getItem(key)))) {
        localStorage.setItem(key, String(seconds));
      }
    } catch {
      setCanSave(false);
    }
  }, [key, record, seconds]);

  const statistics = game ? includeFormatResult(previousGames, game, seconds) : previousGames;

  // A reset can happen while the next puzzle is being generated.
  const pendingTotals = useRef(emptyFormatStatistics);
  function resetStatistics() {
    pendingTotals.current = emptyFormatStatistics;
    setPreviousGames(emptyFormatStatistics);
    setStreak(emptyStreak);
    if (game) setGame(resetBoardResult(game));
    setBests({});
    try {
      clearBests(localStorage);
    } catch {
      setCanSave(false);
    }
  }

  const load = useCallback(async (source: PuzzleOptions | SudokuPuzzle, previous: StatisticsByFormat) => {
    pendingTotals.current = previous;
    try {
      const puzzle = "puzzle" in source ? source : await generator.generate(source.difficulty, source.format);
      const next = createGame(puzzle);
      setBests(loadBests());
      elapsed.current = 0;
      setSeconds(0);
      setPreviousGames(pendingTotals.current);
      setVictory(undefined);
      setGroup(undefined);
      setGame(next);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    const saved = restore();
    if (saved) {
      setBests(loadBests());
      elapsed.current = saved.seconds;
      setSeconds(saved.seconds);
      setPreviousGames(readFormatStatistics(saved.previousGames));
      setStreak(readStreak(saved.streak));
      setGame(saved.game);
      setPreferences({ ...defaults, ...saved.preferences, ...soundPreferences(saved.preferences) });
    } else {
      void load({ difficulty: "easy", format: "classic" }, emptyFormatStatistics);
    }
    if (location.hash === "#bills") {
      setPreferences((current) => ({ ...current, bills: true }));
      window.history.replaceState(window.history.state, "", location.pathname + location.search);
    }
  }, [load]);

  useEffect(() => {
    let midnight: number;
    function refreshDate() {
      window.clearTimeout(midnight);
      const now = new Date();
      setToday(localDate(now));
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      midnight = window.setTimeout(refreshDate, tomorrow.getTime() - now.getTime());
    }
    refreshDate();
    function onVisibility() {
      if (document.hidden) silence();
      else refreshDate();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", silence);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(midnight);
      window.removeEventListener("pagehide", silence);
      silence();
    };
  }, []);

  function move(next: Game, action: Move) {
    if (!game || next === game) return;
    setGame(next);
    if (action === "entry") {
      const day = localDate(new Date());
      setToday(day);
      setStreak(current => recordParticipation(current, day));
    }
    if (!finished) {
      const cue = moveSound(game, next, action, seconds, bests[bestKey(game.difficulty, game.format)]);
      if (action !== "select") setGroup(cue === "group" ? next : undefined);
      if (cue === "win" || cue === "record") setVictory(cue);
      void playSound(cue, preferences);
    }
  }

  function start(source: PuzzleOptions | SudokuPuzzle) {
    return load(source, statistics);
  }

  const lastSave = useRef<{
    history: Game["history"];
    preferences: Preferences;
    previousGames: StatisticsByFormat;
    streak: Streak;
  } | null>(null);
  useEffect(() => {
    if (!game) return;
    const { history } = game;
    let pending: number | undefined;
    function save() {
      window.clearTimeout(pending);
      try {
        localStorage.setItem(
          saveKey,
          JSON.stringify({ game, seconds: elapsed.current, preferences, previousGames, streak }),
        );
        lastSave.current = { history, preferences, previousGames, streak };
      } catch {
        setCanSave(false);
      }
    }
    // Moves replace history. Coalesce selection changes while saving moves immediately.
    const previous = lastSave.current;
    if (
      previous?.history === history &&
      previous.preferences === preferences &&
      previous.previousGames === previousGames &&
      previous.streak === streak &&
      !game.resultExcluded
    ) {
      pending = window.setTimeout(save, 200);
    } else {
      save();
    }
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      window.clearTimeout(pending);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
  }, [game, preferences, previousGames, streak]);

  const running = !!game && !paused && !finished;
  useEffect(() => {
    if (running && preferences.keepAwake) return keepScreenAwake(document, navigator.wakeLock);
  }, [running, preferences.keepAwake]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setSeconds(++elapsed.current);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  return {
    game, move, preferences, setPreferences, start, seconds, finished, lost, error, canSave,
    currentStreak: getCurrentStreak(streak, today),
    longestStreak: streak.longest,
    playedToday: streak.lastPlayed === today,
    bestTimes, record, victory, group, previous, statistics, resetStatistics,
  };
}
