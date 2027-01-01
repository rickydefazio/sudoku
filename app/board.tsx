import { useEffect, useRef } from "react";
import { grids } from "../lib/sudoku";
import { completedCells } from "../lib/feedback";
import { related, type Game } from "../lib/game";

interface Props {
  game: Game;
  highlight: boolean;
  mistakes: boolean;
  solved: boolean;
  group?: Game;
  victory?: "win" | "record";
  select: (index: number) => void;
}

export function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 80 }, (_, i) => {
        // Stagger two fans of paper without randomizing on re-render.
        const side = i % 2 ? 1 : -1;
        const spread = (i * 29 % 80) / 80;
        const lift = (i * 47 % 79) / 79;
        return (
          <i key={i} style={{
            left: side === 1 ? "100%" : "0%",
            "--drift": `${side * (24 - spread * 100)}cqw`,
            "--rise": `-${16 + lift * 62}cqw`,
            "--spin": `${side * (320 + i * 19 % 600)}deg`,
            animationDelay: `calc(var(--burst) + ${i * 31 % 160}ms)`,
            animationDuration: `${1350 + lift * 520}ms`,
          } as React.CSSProperties} />
        );
      })}
    </div>
  );
}

export function Board({ game, highlight, mistakes, solved, victory, group, select }: Props) {
  const { size, boxRows, boxColumns } = grids[game.format];
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!group || !board.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cells = board.current.querySelectorAll(".cell");
    const animations = Array.from(completedCells(group), (i) => {
      const distance = Math.hypot(
        i % size - group.selected % size,
        Math.floor(i / size) - Math.floor(group.selected / size),
      );
      // Implicit endpoints return to the current selection and peer colors.
      return cells[i].animate(
        [{ backgroundColor: "#a1ebd8", offset: 0.28 }],
        { duration: 520, delay: distance * 24, easing: "ease-out" },
      );
    });
    return () => animations.forEach(animation => animation.cancel());
  }, [group, size]);

  const { selected, cells, puzzle, notes, solution } = game;
  return (
    <div
      ref={board}
      className="board grid"
      style={{ gridTemplate: `repeat(${size}, 1fr) / repeat(${size}, 1fr)` }}
      role="group"
      aria-label={game.format === "mini" ? "Mini Sudoku board" : "Sudoku board"}
    >
      {cells.map((digit, i) => {
        const given = !!puzzle[i];
        const wrong = mistakes && !!digit && solution[i] !== digit;
        const active = !solved && selected === i;
        const delay = victory && Math.hypot(
          i % size - selected % size,
          Math.floor(i / size) - Math.floor(selected / size),
        ) * (victory === "record" ? 82 : 60);
        const match = digit !== 0 && cells[selected] === digit;
        const shade = active
          ? "selected"
          : !solved && highlight && match
            ? "match"
            : !solved && highlight && related(selected, i, game.format)
              ? "related"
              : "";
        const value = digit || (notes[i].length ? "notes " + notes[i].join(", ") : "empty");
        const row = Math.floor(i / size) + 1;
        const column = (i % size) + 1;
        const label = `Row ${row}, column ${column}, ${value}`;
        return (
          <button
            key={i}
            disabled={solved}
            style={victory ? { animationDelay: `${delay}ms` } : undefined}
            tabIndex={active ? 0 : -1}
            className={`cell ${shade} ${given ? "given" : ""} ${wrong ? "wrong" : ""}`}
            data-right={column === size ? "edge" : column % boxColumns === 0 ? "box" : undefined}
            data-bottom={row === size ? "edge" : row % boxRows === 0 ? "box" : undefined}
            aria-pressed={active}
            aria-invalid={wrong || undefined}
            aria-label={label + (given ? ", fixed" : wrong ? ", incorrect" : "")}
            onPointerDown={(event) => {
              if (event.isPrimary && event.button === 0 && !active) select(i);
            }}
            onClick={(event) => {
              // Keyboard and assistive technology can click without a pointer press.
              if (event.detail === 0 && !active) select(i);
            }}
          >
            {victory ? <span>{digit}</span> : digit || (
              <span className="marks grid" style={{ gridTemplate: `repeat(${boxRows}, 1fr) / repeat(${boxColumns}, 1fr)` }}>
                {notes[i].map((n) => (
                  <span
                    key={n}
                    style={{
                      gridColumn: ((n - 1) % boxColumns) + 1,
                      gridRow: Math.ceil(n / boxColumns),
                    }}
                  >
                    {n}
                  </span>
                ))}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
