"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import {
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  ChartPie,
  Grid3X3,
  CircleX,
  ChevronDown,
  CircleHelp,
  Clock3,
  Eraser,
  Flame,
  CalendarDays,
  Lightbulb,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Trophy,
  Undo2,
} from "lucide-react";
import {
  combinedStatistics, enter, hint, hintLimit, mistakeLimit, remainingCounts, undo,
  type Game, type StatisticsByFormat,
} from "../lib/game";
import { playSound, silence } from "../lib/sound";
import { bestKey, bestKeys } from "../lib/records";
import { formats, grids, levels, type Difficulty, type Format } from "../lib/sudoku";
import { Board, Confetti } from "./board";
import { Dialog } from "./dialog";
import { UpdateBanner } from "./update-banner";
import { useGame } from "./use-game";

function rules(format: Format) {
  const { size, boxRows, boxColumns } = grids[format];
  return `Use 1–${size} once in each row, column and ${boxRows}×${boxColumns} box.`;
}

const options = {
  bills: "Buffalo Bills theme",
  highlight: "Highlight related squares",
  mistakes: "Highlight mistakes",
  remaining: "Show remaining counts",
  timer: "Show timer",
  keepAwake: "Keep screen awake",
  sound: "Sound effects",
};
const titles = {
  new: "New game",
  pause: "Game paused",
  help: "How to play",
  settings: "Settings",
  statistics: "Statistics",
  reset: "Reset statistics?",
};

function time(seconds: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return pad(Math.floor(seconds / 60)) + ":" + pad(seconds % 60);
}

function VolumeControl({ value, onCommit }: { value: number; onCommit: (volume: number) => void }) {
  // Keep dragging local so we only save the board and preview once per adjustment.
  const [volume, setVolume] = useState(value);
  function commit() {
    if (volume !== value) onCommit(volume);
  }

  return (
    <label className="flex min-h-14 items-center gap-3">
      Volume
      <input
        type="range"
        min="0"
        max="100"
        className="h-11 min-w-0 flex-1 cursor-pointer accent-blue"
        value={volume}
        aria-valuetext={volume + "%"}
        onChange={(event) => {
          const level = event.currentTarget.valueAsNumber;
          setVolume(level);
          if (!level) silence();
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span aria-hidden="true" className="w-12 text-right text-sm tabular-nums">
        {volume}%
      </span>
    </label>
  );
}

function days(count: number) {
  return count + (count === 1 ? " day" : " days");
}

function StatisticsDashboard({ stats, current, longest }: {
  stats: StatisticsByFormat;
  current: number;
  longest: number;
}) {
  const [filter, setFilter] = useState<"all" | Format>("all");
  const { played, wins, winningSeconds } = filter === "all" ? combinedStatistics(stats) : stats[filter];
  const rate = played ? Math.round((wins / played) * 100) : 0;
  const metrics = [
    { label: "Games played", value: played, Icon: Grid3X3 },
    { label: "Wins", value: wins, Icon: Trophy },
    {
      label: "Average completion time",
      value: wins ? time(Math.round(winningSeconds / wins)) : "—",
      Icon: Clock3,
    },
  ];

  return (
    <>
      <div role="group" aria-label="Statistics by format" className="mb-4 grid grid-cols-3 [@media(max-height:760px)]:mb-2">
        {(["all", ...formats] as const).map(option => (
          <button
            key={option}
            className="choice min-h-11 border text-base font-semibold capitalize first:rounded-l-xl last:rounded-r-xl"
            aria-pressed={filter === option}
            onClick={() => setFilter(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <dl className="tabular-nums [@media(max-height:760px)]:[&>div]:py-1.5">
        <div className="mb-1 flex items-center gap-5 rounded-2xl bg-blue/6 px-5 py-3">
          <dt className="font-semibold">Win rate</dt>
          <dd
            className="order-first grid size-20 shrink-0 place-items-center rounded-full bg-blue/10 [@media(max-height:760px)]:size-16"
            style={{ backgroundImage: `conic-gradient(var(--color-blue) ${rate}%, transparent 0)` }}
          >
            <span className="grid size-16 place-items-center rounded-full bg-white text-xl font-bold text-blue [@media(max-height:760px)]:size-13 [@media(max-height:760px)]:text-base">
              {played ? rate + "%" : "—"}
            </span>
          </dd>
        </div>
        {metrics.map(({ label, value, Icon }) => (
          <div key={label} className="flex items-center justify-between gap-3 border-b border-blue/10 py-3">
            <dt className="flex items-center gap-3 text-base [@media(max-height:760px)]:text-sm">
              <Icon size={20} className="shrink-0 text-blue" /> {label}
            </dt>
            <dd className="shrink-0 text-xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      <dl className="mt-4 grid grid-cols-2 divide-x divide-blue/15 rounded-2xl bg-blue/6 py-3 text-center tabular-nums [@media(max-height:760px)]:mt-2 [@media(max-height:760px)]:py-2">
        {[
          { label: "Current streak", value: current, Icon: Flame },
          { label: "Longest streak", value: longest, Icon: CalendarDays },
        ].map(({ label, value, Icon }) => (
          <div key={label}>
            <dt className="flex flex-wrap items-center justify-center gap-1 text-sm">
              <Icon size={16} className="text-blue" /> {label}
            </dt>
            <dd className="mt-1 text-xl font-bold">{days(value)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function PuzzleProgress({ game }: { game: Game }) {
  const total = game.puzzle.filter((digit) => !digit).length;
  const solved = game.cells.filter((digit, i) => !game.puzzle[i] && digit === game.solution[i]).length;
  const percent = Math.round((solved / total) * 100);

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center justify-between font-semibold">
        <span>{solved} of {total} squares solved</span>
        <span className="text-blue">{percent}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-blue/10" aria-hidden="true">
        <div className="h-full rounded-full bg-blue" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export default function Sudoku() {
  const [panel, setPanel] = useState<keyof typeof titles | null>(null);
  const [format, setFormat] = useState<Format>("classic");
  const [level, setLevel] = useState<Difficulty>("easy");
  const [pencil, setPencil] = useState(false);
  const {
    game, move, start, finished, lost, seconds, preferences, setPreferences, error, canSave,
    currentStreak, longestStreak, playedToday,
    bestTimes, record, victory, group, previous, statistics, resetStatistics,
  } = useGame(!!panel);
  const activeFormat = game?.format ?? "classic";
  const { digits, size } = grids[activeFormat];
  const counts = useMemo(
    () => (preferences.remaining && game ? remainingCounts(game) : null),
    [preferences.remaining, game],
  );

  const select = (selected: number) => game && move({ ...game, selected }, "select");
  const erase = () => game && move(enter(game, 0), "erase");
  const undoMove = () => game && move(undo(game), "undo");
  function digit(n: number) {
    if (game && counts?.[n] !== 0) move(enter(game, n, pencil), pencil ? "note" : "entry");
  }
  function togglePencil() {
    setPencil(!pencil);
    void playSound("toggle", preferences);
  }

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (panel || finished || !game) return;
    const { key, ctrlKey, metaKey, altKey } = event;
    if (altKey) return;
    if (ctrlKey || metaKey) {
      if (key.toLowerCase() !== "z") return;
      event.preventDefault();
      undoMove();
      return;
    }
    const arrows: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -size,
      ArrowDown: size,
    };
    if (key in arrows) {
      event.preventDefault();
      const i = game.selected;
      const next = i + arrows[key];
      if (next < 0 || next >= game.cells.length || Math.abs((next % size) - (i % size)) > 1) return;
      select(next);
      document.querySelectorAll<HTMLButtonElement>(".cell")[next]?.focus();
    } else if (key.length === 1 && digits.includes(+key)) {
      digit(+key);
    } else if (["0", "Backspace", "Delete"].includes(key)) {
      event.preventDefault();
      erase();
    } else if (key.toLowerCase() === "n" && !event.repeat) {
      togglePencil();
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  function newGame() {
    setFormat(activeFormat);
    setLevel(game?.difficulty ?? "easy");
    setPanel("new");
  }

  function begin() {
    void start({ difficulty: level, format });
    setPencil(false);
    setPanel(null);
  }

  const hasStatistics = longestStreak > 0 ||
    formats.some(format => statistics[format].played > 0) ||
    bestKeys.some(key => bestTimes[key] !== undefined);
  const streakLabel = days(currentStreak) + (playedToday ? ", played today" : ", no answer yet today");
  const close = () => setPanel(null);
  const actions = [
    {
      label: "Undo",
      Icon: Undo2,
      act: undoMove,
      disabled: !game?.history.length,
    },
    { label: "Erase", Icon: Eraser, act: erase, variant: "toolbar-erase" },
    { label: "Notes", Icon: Pencil, act: togglePencil, pressed: pencil },
    {
      label: "Hint",
      Icon: Lightbulb,
      act: () => game && move(hint(game), "hint"),
      disabled: !game?.hintsLeft,
      badge: game?.hintsLeft,
    },
  ];

  return (
    <main className="shell select-none" data-format={activeFormat} data-theme={preferences.bills ? "bills" : undefined}>
      {preferences.bills && <div className="flurries" aria-hidden="true" />}
      <header className="flex items-center justify-between">
        <h1 className="flex items-center gap-3 font-bold tracking-tight">
          {preferences.bills ? (
            <>
              <svg aria-hidden="true" viewBox="0 0 128 78" width="2em">
                <path fill="#0645b9" stroke="white" strokeWidth="4" strokeLinejoin="round"
                  d="M5 48 24 28 41 21 57 20 76 6 94 5 108 12 115 22 125 28 121 39
                     109 40 100 52 88 48 74 67 59 72 65 62 74 47 55 46 40 41 28 56
                     5 61 12 53 22 50 27 37Z" />
                <path fill="#002363" d="m70 29 10 10 8-6-2 10 12 5 8-12 14-1-1-4-16-4-10 4-4-13Z"/>
                <path fill="white" d="M99 23q-10-2-9-14 5 9 17 10Zm12 2 6 2-4 2Z"/>
                <path stroke="white" strokeWidth="2" fill="#eb153f" d="M2 16 87 27 78 35 2 23Z"/>
              </svg>
              <span><small>Buffalo Bills</small>Sudoku</span>
            </>
          ) : (
            <>
              <span className="logo grid grid-cols-3" aria-hidden="true">
                {grids.classic.digits.map((n) => (
                  <span key={n} />
                ))}
              </span>
              Sudoku
            </>
          )}
        </h1>
        <div className="flex items-center gap-2 sm:gap-3">
          <span role="img" aria-label={`Daily streak: ${streakLabel}`} title={streakLabel}>
            <Flame className="streak-flame" fill={playedToday ? "currentColor" : "none"} />
          </span>
          <button
            className="icon-button"
            aria-label="Statistics"
            title="Statistics"
            aria-haspopup="dialog"
            onClick={() => setPanel("statistics")}
          >
            <ChartPie />
          </button>
          <button className="icon-button" aria-label="How to play" onClick={() => setPanel("help")}>
            <CircleHelp />
          </button>
          <button
            className="icon-button"
            aria-label="Settings"
            onClick={() => setPanel("settings")}
          >
            <Settings />
          </button>
        </div>
      </header>
      <UpdateBanner canSave={canSave} />

      <div className="play-area">
        <div className="status flex items-center justify-between">
          <button
            className="level flex items-center gap-2 capitalize"
            onClick={newGame}
            aria-haspopup="dialog"
          >
            <ChartNoAxesColumnIncreasing size={22} strokeWidth={3} className="text-blue" />
            <span>
              {activeFormat === "mini" && <span className="mini-label">Mini<span> · </span></span>}
              {game?.difficulty ?? "easy"}
            </span>
            <ChevronDown size={18} strokeWidth={2.5} />
          </button>
          <span role="status" className="text-sm tabular-nums">
            <span>Mistakes</span> {game?.mistakeCount ?? 0}/{mistakeLimit}
          </span>
          <div className="timer flex items-center gap-2.5">
            {preferences.timer && (
              <>
                <Clock3 size={20} />
                <span className="tabular-nums">{preferences.bills && <span>Clock</span>}{time(seconds)}</span>
              </>
            )}
            {!finished && (
              <button
                aria-label="Pause"
                className="pause grid place-items-center"
                onClick={() => setPanel("pause")}
              >
                <Pause size={18} fill="currentColor" />
              </button>
            )}
          </div>
        </div>
        <section inert={lost} data-victory={victory} className="puzzle relative" aria-label="Puzzle">
          {game ? (
            <Board
              game={game}
              {...preferences}
              solved={finished && !lost}
              victory={victory}
              group={group}
              select={select}
            />
          ) : (
            <div className="board grid place-items-center">
              {error ? "Couldn’t load puzzle" : "Loading…"}
            </div>
          )}
          {victory && <Confetti />}
          {panel === "pause" && <div className="absolute inset-0 rounded-xl bg-white" />}
        </section>

        {finished ? (
          <section className={lost ? "win text-center" : "win completion text-center"} role="status">
            {lost ? (
              <>
                <CircleX size={50} className="mx-auto mb-3 text-red-700 [@media(max-height:800px)]:hidden" />
                <h2 className="text-3xl font-bold">Game over</h2>
                <p className="mt-2 mb-5 [@media(max-height:800px)]:my-2">
                  You made {mistakeLimit} mistakes.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    if (game) void start(game);
                    setPencil(false);
                  }}
                >
                  <RotateCcw /> Retry puzzle
                </button>
              </>
            ) : (
              game && (
                <>
                  {preferences.bills && <p className="touchdown">Touchdown! Go Bills!</p>}
                  <div className="summary-heading flex items-center justify-center gap-3">
                    {record ? (
                      <Trophy className="shrink-0 text-amber-700" size={36} />
                    ) : (
                      <CircleCheck className="shrink-0 text-blue" size={36} />
                    )}
                    <div className="text-left">
                      <h2 className="text-xl font-bold">
                        {record ? previous === undefined ? "First personal best!" : "New personal best!" : "Well done!"}
                      </h2>
                      <p className="text-sm font-medium">
                        {activeFormat === "mini" && "Mini · "}<span className="capitalize">{game.difficulty}</span> puzzle solved
                      </p>
                    </div>
                  </div>
                  <dl className="summary grid grid-cols-2 tabular-nums">
                    {preferences.timer && (
                      <>
                        <div>
                          <dt>Time</dt>
                          <dd>{time(seconds)}</dd>
                        </div>
                        <div className="text-blue">
                          <dt>{record && previous !== undefined ? "Previous best" : "Personal best"}</dt>
                          <dd>{game.resultExcluded ? "—" : time(previous ?? seconds)}</dd>
                        </div>
                      </>
                    )}
                    <div>
                      <dt>Mistakes</dt>
                      <dd>{game.mistakeCount}</dd>
                    </div>
                    <div>
                      <dt>Hints used</dt>
                      <dd>{hintLimit - game.hintsLeft}</dd>
                    </div>
                  </dl>
                </>
              )
            )}
            <button
              className={
                lost
                  ? "mt-3 flex min-h-11 items-center justify-center gap-2 font-semibold text-blue"
                  : "primary"
              }
              onClick={newGame}
            >
              <Plus /> New game
            </button>
          </section>
        ) : (
          <section className="controls" aria-label="Game controls">
            <div className="actions flex justify-between">
              {actions.map(({ label, Icon, act, pressed, disabled, variant, badge }) => (
                <button
                  className={`action flex flex-col items-center ${variant ?? ""}`}
                  key={label}
                  onClick={act}
                  aria-label={badge !== undefined ? `${label}, ${badge} remaining` : undefined}
                  aria-pressed={pressed}
                  disabled={disabled || !game}
                >
                  <span className="round grid place-items-center">
                    <Icon />
                  </span>
                  {label}
                  {!!badge && <span className="hint-count" data-count={badge}>{badge}</span>}
                </button>
              ))}
            </div>
            <div className="keypad grid" data-notes={pencil}>
              {digits.map((n) => (
                <button
                  className={counts?.[n] === 0 ? "number invisible" : "number"}
                  key={n}
                  disabled={!game || counts?.[n] === 0}
                  aria-label={counts ? `${n}, ${counts[n]} remaining` : undefined}
                  onClick={() => digit(n)}
                >
                  {n}
                  {counts && <span className="remaining">{counts[n]}</span>}
                </button>
              ))}
              {activeFormat === "classic" && (
                <button className="keypad-erase" onClick={erase} disabled={!game}>
                  <Eraser size={23} />
                  Erase
                </button>
              )}
            </div>
          </section>
        )}
      </div>
      {preferences.bills && (
        <div className="endzone" aria-hidden="true">Orchard Park · NY</div>
      )}
      {game && !finished && game.cells.every(Boolean) && (
        <p role="status" className="mt-3 rounded-lg bg-white p-3 text-center">
          The board is full, but there’s a mistake.{" "}
          {game.hintsLeft ? "Use Hint to correct one square." : "Check your entries."}
        </p>
      )}
      {!canSave && <p role="alert">Progress can’t be saved on this device.</p>}
      {error && (
        <button className="primary mt-4" onClick={begin}>
          Try loading again
        </button>
      )}
      {panel && (
        <Dialog key={panel} title={titles[panel]} close={close}>
          {panel === "new" && (
            <>
              <div role="group" aria-label="Format" className="grid grid-cols-2">
                {formats.map((option) => (
                  <button
                    key={option}
                    onClick={() => setFormat(option)}
                    aria-pressed={format === option}
                    className="choice rounded-xl border py-3 font-semibold capitalize first:rounded-r-none last:rounded-l-none"
                  >
                    {option} {grids[option].size}×{grids[option].size}
                  </button>
                ))}
              </div>
              <p className="mt-3 mb-5 text-base">{rules(format)}</p>
              <fieldset className="mb-5">
                <legend className="mb-2 font-bold">Difficulty</legend>
                <div className="grid grid-cols-2 gap-3">
                  {levels.map((d) => {
                    const best = bestTimes[bestKey(d, format)];
                    return (
                      <button
                        key={d}
                        onClick={() => setLevel(d)}
                        aria-pressed={level === d}
                        className="choice rounded-xl border py-3 font-semibold capitalize"
                      >
                        {d}
                        {preferences.timer && best !== undefined && (
                          <span className="mt-1 flex items-center justify-center gap-1 text-sm font-medium normal-case tabular-nums">
                            <Trophy size={14} aria-hidden="true" /> Best {time(best)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {!!game?.history.length && !finished && (
                <p className="mb-5">Starting a new game will replace your current puzzle.</p>
              )}
              <button className="primary" onClick={begin}>
                Start game
              </button>
              <button className="mt-2 min-h-11 w-full font-semibold" onClick={close}>
                Cancel
              </button>
            </>
          )}
          {panel === "help" && (
            <div className="space-y-4 leading-relaxed">
              <p>{rules(activeFormat)}</p>
              <p>
                Tap an empty square, then a number. Dark numbers are fixed. You can erase or replace
                your entries.
              </p>
              <p>
                Your third wrong answer ends the game. Notes don’t count. Erasing or undoing
                an answer won’t remove a mistake.
              </p>
              <p>
                Turn on <b>Notes</b> to mark possible numbers. Tap a number again to remove the
                note. Turn Notes off to enter your answer.
              </p>
              <p>
                The small count on each key shows how many more times you need to place that
                number correctly. Completed keys disappear. Turn off <b>Show remaining counts</b> in
                Settings to keep all keys visible.
              </p>
              <p>
                <b>Hint</b> fills one square. You get three hints per game. <b>Undo</b> takes back
                your last move without restoring a used hint.
              </p>
              <button className="primary" onClick={close}>
                Got it
              </button>
            </div>
          )}
          {panel === "statistics" && (
            <>
              <StatisticsDashboard stats={statistics} current={currentStreak} longest={longestStreak} />
              <p className="my-4 text-sm text-slate-600 [@media(max-height:760px)]:my-2">
                Both formats share a streak. Your first answer each day counts, even if it’s wrong.
                {!canSave && " Changes can’t be saved on this device."}
              </p>
              <button className="primary" onClick={close}>Done</button>
              {hasStatistics && (
                <button
                  className="mt-2 min-h-11 w-full font-semibold text-red-700"
                  onClick={() => setPanel("reset")}
                >
                  Reset all statistics
                </button>
              )}
            </>
          )}
          {panel === "reset" && (
            <>
              <p className="mb-5">
                This permanently clears streaks, statistics and personal bests for both formats on this device.
                Your current puzzle and settings will stay the same.
              </p>
              <button className="primary" onClick={() => setPanel("statistics")}>
                Cancel
              </button>
              <button
                className="mt-2 min-h-11 w-full font-semibold text-red-700"
                onClick={() => {
                  resetStatistics();
                  setPanel("statistics");
                }}
              >
                Confirm reset
              </button>
            </>
          )}
          {panel === "settings" && (
            <>
              {(Object.keys(options) as (keyof typeof options)[]).map((key) => (
                <label
                  key={key}
                  className="flex min-h-14 cursor-pointer items-center justify-between gap-3"
                >
                  {options[key]}
                  {key === "keepAwake" && !navigator.wakeLock && (
                    <span className="text-sm">Unavailable in this browser</span>
                  )}
                  <input
                    type="checkbox"
                    className="size-6 accent-blue"
                    checked={preferences[key]}
                    disabled={key === "keepAwake" && !navigator.wakeLock}
                    onChange={() => {
                      const next = { ...preferences, [key]: !preferences[key] };
                      setPreferences(next);
                      if (key === "sound") {
                        if (next.sound) void playSound("preview", next);
                        else silence();
                      }
                    }}
                  />
                </label>
              ))}
              {preferences.sound && (
                <VolumeControl
                  value={preferences.volume}
                  onCommit={(volume) => {
                    const next = { ...preferences, volume };
                    setPreferences(next);
                    void playSound("preview", next);
                  }}
                />
              )}
              <button className="primary mt-5" onClick={close}>
                Done
              </button>
            </>
          )}
          {panel === "pause" && (
            <>
              {game && <PuzzleProgress game={game} />}
              <button className="primary" onClick={close}>
                <Play size={21} /> Resume
              </button>
            </>
          )}
        </Dialog>
      )}
    </main>
  );
}
