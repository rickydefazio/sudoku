import { useCallback, useEffect, useRef, useState } from "react";
import { createGame, hintLimit, isComplete, type Game } from "../lib/game";
import { generator } from "../lib/generator";
import { levels, type Difficulty } from "../lib/sudoku";

const saveKey = "sudoku.v1";
const defaults = { timer: true, highlight: true, mistakes: true, remaining: true };
type Preferences = typeof defaults;
interface Save {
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
      !Number.isFinite(seconds) ||
      ![game.cells, game.puzzle, game.solution, game.notes].every((a) => a.length === 81) ||
      !game.notes.every(Array.isArray) ||
      !Array.isArray(game.history)
    )
      return null;
    // Older saves predate the hint limit.
    game.hintsLeft ??= hintLimit;
    return data;
  } catch {
    return null;
  }
}

export function useGame(paused: boolean) {
  const [game, setGame] = useState<Game>();
  const [seconds, setSeconds] = useState(0);
  const [preferences, setPreferences] = useState(defaults);
  const [error, setError] = useState(false);
  const [canSave, setCanSave] = useState(true);
  const elapsed = useRef(0);
  const complete = !!game && isComplete(game);

  const start = useCallback(async (difficulty: Difficulty) => {
    try {
      const next = createGame(await generator.generate(difficulty));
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
      setPreferences({ ...defaults, ...saved.preferences });
    } else {
      void start("easy");
    }
    if (
      process.env.NODE_ENV === "production" &&
      location.protocol !== "file:" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch(console.warn);
    }
  }, [start]);

  useEffect(() => {
    if (!game) return;
    function save() {
      try {
        localStorage.setItem(
          saveKey,
          JSON.stringify({ game, seconds: elapsed.current, preferences }),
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
  }, [game, preferences]);

  const running = !!game && !paused && !complete;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setSeconds(++elapsed.current);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  return { game, setGame, preferences, setPreferences, start, seconds, complete, error, canSave };
}
