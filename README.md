# FF7Remake Ledger
> **Spoiler warning:** this page describes the whole game. The app itself hides what you haven't reached.

A static web page that reads a FINAL FANTASY VII REMAKE INTERGRADE (PC) save file in your browser and shows it in three tabs:

- **Play Log** (`#/playlog`, the default): the game's own Play Log, row by row, with the game's own counts, what's missing in the chapters you've reached, and a per-enemy Battle Log.
- **Choices** (`#/choices`): the choices you made, chapter by chapter, and a planner for replays.
- **Outfits** (`#/outfits`): what the save records for that tab.

In Chrome, Edge and other Chromium-based browsers the page keeps a handle to the chosen save, so **Refresh** reads it again after you save in-game, and an opt-in switch does that every 30 seconds (the button spins and ticks each time; the page redraws only when the file changed, so open rows stay open). Other browsers only give the page a copy of the file, so there you choose the save again instead.

The page works before a save is loaded: under "Everything", Choices shows its full map; otherwise each tab says what it needs.

Unofficial fan tool, not affiliated with Square Enix. Licensed under GPL-3.0.

## Privacy

The save is read into memory with `File.arrayBuffer()` and never stored, uploaded or edited. Refresh reads the same file again; the file handle is kept in memory for this visit only. The page's Content-Security-Policy allows scripts and styles only from the site itself (`'self'`) and blocks every network connection (`connect-src 'none'`); the data ships as ES modules because the policy also blocks `fetch`. No inline scripts or styles.

## Spoilers

One control beside the tabs, "Show", decides what every tab may show. It has three levels and remembers your pick in this browser:

- **What I've seen** (the default): only chapters up to the one you're playing, and in them only what your save has seen or done: choices whose scene you played, odd jobs you finished, Play Log items you've done or collected, outfits you own. A choice decided off screen (a hidden score, a scene that depends on earlier answers) shows only the outcome you got; a choice from an on-screen menu lists every option you read. Nothing you missed is shown or hinted at.
- **What I missed**: the same chapters, plus what you missed or haven't done yet in them, marked ("Not reached", "Missed", "Not finished", or listed under "N missing").
- **Everything** (spoilers, for trophy hunting): every chapter and everything in it.

"The chapter you're playing" is the save's current chapter, also after the ending: replaying Chapter 3 from Chapter Select shows Chapters 1–3 only, under "What I missed" too. There are no exceptions, the Chapter 14 night visit and its replay planner included. Under the first two levels:

- A Play Log row, a tab or an enemy's area appears only once you reach the chapter it belongs to (the Outfits tab, for example, from Chapter 9, and under "What I've seen" once a character owns an outfit); a row that shows keeps the game's own count (for example 3/20), even when the items behind it are hidden.
- What only a cleared game can have (Hard mode, the post-game simulator courses, hints that need Chapter Select) also needs a cleared save.
- Text about what a choice decides later (the Chapter 14 rule and your save's prediction, for example) waits until that scene is reached.
- Items with no known main-story chapter appear only under "Everything".

A save with no main-story chapter (an INTERmission save) gets a notice on every tab instead.

## How it works

The game keeps its story progress as a bitfield of story flags at save offset `0x42780` (flag *n* is bit `n % 8` of byte `0x42780 + n/8`). A slot save is recognised by its size (9 434 752 bytes), the magic `RESD` at `0x10` and format version 7 at `0x20` (the game itself ignores the progress in saves of other versions). The chapter being played comes from the "chapter started" flags 800–817; the area byte at `0x28` only tracks where the save was made, so it is just the fallback. The Play Log also reads the inventory, the learned enemy skills and the enemy records. All of it was found by reading the game's code and data tables from the running game, and checked against the in-game Play Log and 34 real saves. See [docs/save-format.md](docs/save-format.md).

Hints and requirements are only shown where at least two guides agree: IGN, the Final Fantasy Wiki, Game8, Fextralife and PowerPyx for the outfits; PowerPyx, Samurai Gamers, RPGSite, Inverse, GameRant, GameWith and Gamer Guides for the Play Log; RPG Site, Gamepressure, Fextralife and PowerPyx for the choices. The Chapter 14 visitor rule is read from the game's own rule tables (it counts cleared odd jobs for Tifa in Chapter 3 and Aerith in Chapter 8; the Chapter 10 sewer pick breaks ties), which disagrees with guides that say the flowers, the drink or the Wall Market answers count.

## Development

```
npm ci             # TypeScript, ESLint, Tailwind CSS 4 + daisyUI 5 (all build-time only)
npm run check      # typecheck (tsc --noEmit) + lint (ESLint, zero warnings) + unit tests; CI runs this before every build
npm test           # node --test "tests/**/*.test.ts": the .ts tests run directly (Node 22.18+; CI uses 24)
npm run build      # -> a fresh dist/: minified app.css, index.html and src/**/*.js (tsc, then esbuild per module; no bundler)
FF7R_SAVE_DIR=/path/to/saves npm test   # also checks the real saves in that folder (read-only)
```

Code layout:

- `src/core/`: what the features share: the save reader (`save-format.ts`, `save.ts`), the spoiler gate (`spoiler-gate.ts`: what each scope lets a tab show) and the `el()` / `icon()` DOM helpers (`dom.ts`).
- `src/features/playlog/`, `src/features/choices/`, `src/features/dresses/` (the Outfits tab): one folder per tab, each with a pure `report.ts` (validated save to report), a `view.ts` (report to DOM nodes) and its catalogue.
- `src/app/`: `tabs.ts` (the route table: which tabs the nav offers, which one a hash selects, and what each shows; it builds the spoiler gate once per render), `file-info.ts` (the saved-time format), `save-source.ts` (the file picker and drops; in Chromium-based browsers a file handle, so Refresh and the opt-in 30-second auto-refresh can read the save again), `preferences.ts` (the remembered choices: System / Light / Dark, and the "Show" level) and `main.ts`, the only module with side effects.
- `src/app.css`: the Material 3 colour roles as daisyUI themes (mako-light / mako-dark), and the few rules daisyUI has no component for.
- `tests/core/`, `tests/features/<name>/`, `tests/app/`; shared fixtures in `tests/fixtures/` (synthetic saves, a DOM shim, and `real-save.json`: only the byte ranges the Play Log reads, carved from a real save with `node scripts/carve-save-fixture.ts <save>`). A full save placed in `test-saves/` (git-ignored) is compared with that fixture.

Developer documentation with UML diagrams is in [docs/](docs/README.md), which starts with a reading path ("Start here"): [architecture](docs/architecture.md), [data flow](docs/data-flow.md), [data model](docs/data-model.md), [save format](docs/save-format.md).

The workflow in `.github/workflows/pages.yml` runs `npm ci`, `npm run check` and `npm run build`, then publishes `dist/` to GitHub Pages in a separate deploy job. It clones with plain `git clone` and checks out the exact commit, so it also works with this SHA-256 repository.

## History

FF7Remake Ledger merges three earlier sites, **ff7r-dress-tracker**, **ff7r-playlog** and **ff7r-choices**, with their full git history: each was merged in under `sites/<name>/` and then moved into place with `git mv`, so `git log --follow` on a moved file (for example `src/features/choices/planner.ts`) reaches back to its first commit in the old site.
