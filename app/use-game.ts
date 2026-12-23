import { useCallback, useEffect, useRef, useState } from "react";
import { createGame, hasLost, hintLimit, isComplete, type Game } from "../lib/game";
import { generator } from "../lib/generator";
import { levels, type Difficulty, type SudokuPuzzle } from "../lib/sudoku";

const saveKey = "sudoku.v1";
const defaults = { timer: true, highlight: true, mistakes: true, remaining: true };
type Preferences = typeof defaults;
type BestTimes = Partial<Record<Difficulty, number>>;
interface Save {
  bestTimes?: BestTimes;
  game: Game;
  seconds: number;
  preferences: Preferences;
}

function restore(): Save | null {
  try {
    const data: Save = JSON.parse(localStorage.getItem(saveKey) || "null");
    const { game, seconds } = data;
    if (
      !levels.includes(game.difficulty) ||
      !Number.isSafeInteger(seconds) || seconds < 0 ||
      ![game.cells, game.puzzle, game.solution, game.notes].every((a) => a.length === 81) ||
      !game.notes.every(Array.isArray) ||
      !Array.isArray(game.history)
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
  const [seconds, setSeconds] = useState(0);
  const [bestTimes, setBestTimes] = useState<BestTimes>({});
  const [preferences, setPreferences] = useState(defaults);
  const [error, setError] = useState(false);
  const [canSave, setCanSave] = useState(true);
  const elapsed = useRef(0);
  const lost = !!game && hasLost(game);
  const won = game && !lost && isComplete(game);
  const finished = lost || !!won;
  const best = game && bestTimes[game.difficulty];
  if (won && (best === undefined || !Number.isSafeInteger(best) || best < 0 || seconds < best)) {
    setBestTimes({ ...bestTimes, [game.difficulty]: seconds });
  }

  const start = useCallback(async (source: Difficulty | SudokuPuzzle) => {
    try {
      const puzzle = typeof source === "string" ? await generator.generate(source) : source;
      const next = createGame(puzzle);
      elapsed.current = 0;
      setSeconds(0);
      setGame(next);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    const saved = restore();
    if (saved) {
      elapsed.current = saved.seconds;
      setSeconds(saved.seconds);
      setGame(saved.game);
      setBestTimes(saved.bestTimes ?? {});
      setPreferences({ ...defaults, ...saved.preferences });
    } else {
      void start("easy");
    }
  }, [start]);

  useEffect(() => {
    if (!game) return;
    function save() {
      try {
        localStorage.setItem(
          saveKey,
          JSON.stringify({ game, seconds: elapsed.current, preferences, bestTimes }),
        );
      } catch {
        setCanSave(false);
      }
    }
    save();
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
  }, [game, preferences, bestTimes]);

  const running = !!game && !paused && !finished;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setSeconds(++elapsed.current);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  return { game, setGame, preferences, setPreferences, start, seconds, best, finished, lost, error, canSave };
}
