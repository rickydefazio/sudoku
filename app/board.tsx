import { related, type Game } from "../lib/game";

interface Props {
  game: Game;
  highlight: boolean;
  mistakes: boolean;
  select: (index: number) => void;
}

export function Board({ game, highlight, mistakes, select }: Props) {
  const { selected, cells, puzzle, notes, solution } = game;
  return (
    <div className="board grid grid-cols-9 grid-rows-9" role="group" aria-label="Sudoku board">
      {cells.map((digit, i) => {
        const given = !!puzzle[i];
        const wrong = mistakes && !!digit && solution[i] !== digit;
        const active = selected === i;
        const match = digit !== 0 && cells[selected] === digit;
        const shade = active
          ? "selected"
          : highlight && match
            ? "match"
            : highlight && related(selected, i)
              ? "related"
              : "";
        const value = digit || (notes[i].length ? "notes " + notes[i].join(", ") : "empty");
        const label = `Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}, ${value}`;
        return (
          <button
            key={i}
            tabIndex={active ? 0 : -1}
            className={`cell ${shade} ${given ? "given" : ""} ${wrong ? "wrong" : ""}`}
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
            {digit || (
              <span className="marks grid grid-cols-3 grid-rows-3">
                {notes[i].map((n) => (
                  <span
                    key={n}
                    style={{
                      gridColumn: ((n - 1) % 3) + 1,
                      gridRow: Math.ceil(n / 3),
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
