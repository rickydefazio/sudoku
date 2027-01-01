# Sudoku

An ad-free, client-side Sudoku game built with Next.js, React, TypeScript and Tailwind CSS. A new player starts on Easy. The game saves one puzzle, up to 100 undo steps, personal best times by difficulty, and your settings in local storage on the current device. Clearing site data clears the saved game and records.

## Development

Use Node 24 LTS or newer and npm. From this folder, run `npm ci` followed by `npm run dev`. Open [localhost:3000](http://localhost:3000).

- `npm test` tests the generator, notes, hints, corrections, undo, completion, sound priorities and preferences.
- `npm run typecheck` checks TypeScript.
- `npm run build` exports the static site to `out/` and generates its offline service worker. No server runtime or API keys are needed for hosting.

## Install on an iPhone

Host the contents of `out/` at the root of a dedicated HTTPS origin. Serve `sw.js` as JavaScript with revalidation enabled. The service worker is only registered in production. For a local production check, run `python3 -m http.server 8080 --bind 127.0.0.1 --directory out` on a Mac and open [localhost:8080](http://localhost:8080).

Open the HTTPS site in Safari on the iPhone. Choose Share, then Add to Home Screen. Enable Open as Web App if shown and tap Add. Open it from the Home Screen while online for the first launch. Once the cache is ready, close the game, switch to airplane mode and reopen it to check offline play.

## Play

Select a square and then a number. The third wrong answer ends the game. Choose Retry puzzle to start the same puzzle over with a fresh timer and three hints. Undoing or erasing an answer keeps the mistake count. Notes toggles pencil marks, which never count as mistakes. Hint fills the selected square or the next unfinished one. New game and the difficulty button both open the difficulty chooser. Only Start game replaces the current puzzle.

Enter an answer each local calendar day to keep your streak going across puzzles and difficulties. The flame fills after your first answer, even if it is wrong. Notes, hints, erasing and undo do not earn or remove credit. An empty flame means you have yet to play today. Missing a full day ends the current streak. Statistics shows your current and longest streaks on this device. Reset statistics clears both.

The completion summary shows difficulty, mistakes, and hints used. Your first solve or a faster time sets a personal best for that difficulty. With Show timer enabled, the summary includes your time and personal best, and the difficulty chooser shows your records. Turning it off hides times but still saves records.

Sound effects default to 100% volume. In Settings, turn off **Sound effects** for silent play or adjust **Volume**. A short chime previews the level when you enable sounds or finish adjusting the slider. The game remembers the level even while muted.

Sounds are generated on the device with Web Audio and work offline without audio downloads. Only player actions trigger sounds. A move that completes several groups plays one chime, and the final move plays only the ending melody.

With a keyboard, use the arrow keys, digits 1–9, N for notes, Backspace or Delete to erase, and Command-Z or Control-Z to undo.

## Generator boundary

`lib/sudoku.ts` defines the public types. `lib/generator.ts` is the only module importing `sudoku-gen`. It converts the package's strings into row-major number arrays, with zero for an empty cell. Replace the exported generator with another implementation of `SudokuGenerator` to change puzzle sources. The game rules in `lib/game.ts` have no React or package dependency.
