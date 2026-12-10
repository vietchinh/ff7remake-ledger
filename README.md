# FF7Remake Ledger

A static web page that reads a FINAL FANTASY VII REMAKE INTERGRADE (PC) save file in your browser and shows it in three tabs:

- **Play Log** (`#/playlog`, the default): the game's own Play Log, all 15 rows in the game's order with the same `done/total`, plus what's still missing, a per-enemy Battle Log and cross-checked "how to get" hints.
- **Choices** (`#/choices`): the choices you made, chapter by chapter (story answers, odd jobs, minigame results, relationship scenes), as a mosaic of chapter tiles or as a timeline, the Chapter 14 night-visit rule and, after the ending, a Chapter Select replay planner.
- **Outfits** (`#/outfits`): which of the nine Wall Market dresses you have, what each missing one needs, and what your current playthrough will give.

The tabs work before a save is loaded: under "Everything", Choices shows its full map; otherwise each tab says what it needs.

Unofficial fan tool, not affiliated with Square Enix. Licensed under GPL-3.0.

## Privacy

The save is read into memory with `File.arrayBuffer()` and never stored, uploaded or edited. The page's Content-Security-Policy allows scripts and styles only from the site itself (`'self'`) and blocks every network connection (`connect-src 'none'`); the data ships as ES modules because the policy also blocks `fetch`. No inline scripts or styles.

## Spoilers

One control beside the tabs, "Show", decides what every tab may show. It has three levels and remembers your pick in this browser:

- **What I've seen** (the default): only chapters up to the one you're playing, and in them only what your save has seen or done: choices whose scene you played, odd jobs you finished, Play Log items you've done or collected, outfits you own. Nothing you missed is shown or hinted at.
- **What I missed**: the same chapters, plus what you missed or haven't done yet in them, marked ("Not reached", "Missed", "Not finished", or listed under "N missing").
- **Everything** (spoilers, for trophy hunting): every chapter and everything in it, as the page showed before.

"The chapter you're playing" is the save's current chapter, also after the ending: replaying Chapter 3 from Chapter Select shows Chapters 1–3 only, under "What I missed" too. That includes the Chapter 14 night visit and its replay planner: while you replay an earlier chapter, only "Everything" shows them. Each Play Log row always shows the game's own count (for example 3/20), and Outfits the game's "N of 9", even when the items behind them are hidden; rows whose name would give a later chapter away (a character's outfits, Chapter 14) appear only once you reach that chapter. Items with no known main-story chapter appear only under "Everything".

> **Spoiler warning:** the rest of this README and everything in [docs/](docs/README.md) name chapters, scenes, odd jobs, outfits and outcomes from the whole game.

## How it works

The game keeps its story progress as a bitfield of story flags at save offset `0x42780` (flag *n* is bit `n % 8` of byte `0x42780 + n/8`). A slot save is recognised by its size (9 434 752 bytes), the magic `RESD` at `0x10` and format version 7 at `0x20` (the game itself ignores the progress in saves of other versions). The chapter being played comes from the "chapter started" flags 800–817; the area byte at `0x28` only tracks where the save was made, so it is just the fallback. The Play Log also reads the inventory, the learned enemy skills and the enemy records. All of it was found by reading the game's code and data tables from the running game, and checked against the in-game Play Log and 34 real saves. See [docs/save-format.md](docs/save-format.md).

Hints and requirements are only shown where at least two guides agree: IGN, the Final Fantasy Wiki, Game8, Fextralife and PowerPyx for the outfits; PowerPyx, Samurai Gamers, RPGSite, Inverse, GameRant, GameWith and Gamer Guides for the Play Log; RPG Site, Gamepressure, Fextralife and PowerPyx for the choices. The Chapter 14 visitor rule is read from the game's own rule tables (it counts cleared odd jobs for Tifa in Chapter 3 and Aerith in Chapter 8; the Chapter 10 sewer pick breaks ties), which disagrees with guides that say the flowers, the drink or the Wall Market answers count.

## Development

```
npm ci             # TypeScript, ESLint, Tailwind CSS 4 + daisyUI 5 (all build-time only)
npm run check      # typecheck (tsc --noEmit) + lint (ESLint, zero warnings) + unit tests; CI runs this before every build
npm test           # node --test "tests/**/*.test.ts": the .ts tests run directly (Node 22.18+; CI uses 24)
npm run build      # -> dist/: minified app.css, index.html and src/**/*.js (tsc, then esbuild per module; no bundler)
FF7R_SAVE_DIR=/path/to/saves npm test   # also checks the real saves in that folder (read-only)
```

Code layout:

- `src/core/`: what the features share: the save reader (`save-format.ts`, `save.ts`), the spoiler gate (`spoiler-gate.ts`: what each scope lets a tab show) and the `el()` / `icon()` DOM helpers (`dom.ts`).
- `src/features/playlog/`, `src/features/choices/`, `src/features/dresses/` (the Outfits tab): one folder per tab, each with a pure `report.ts` (validated save to report), a `view.ts` (report to DOM nodes) and its catalogue.
- `src/app/`: `tabs.ts` (the route table: which tab, and what it shows; it builds the spoiler gate once per render), `file-info.ts` (the saved-time format), `preferences.ts` (the remembered choices: System / Light / Dark, and the "Show" level) and `main.ts`, the only module with side effects.
- `src/app.css`: the Material 3 colour roles as daisyUI themes (mako-light / mako-dark), and the few rules daisyUI has no component for.
- `tests/core/`, `tests/features/<name>/`, `tests/app/`; shared fixtures in `tests/fixtures/` (synthetic saves, a DOM shim, and `real-save.json`: only the byte ranges the Play Log reads, carved from a real save with `node scripts/carve-save-fixture.ts <save>`). A full save placed in `test-saves/` (git-ignored) is compared with that fixture.

Developer documentation with UML diagrams is in [docs/](docs/README.md), which starts with a reading path ("Start here"): [architecture](docs/architecture.md), [data flow](docs/data-flow.md), [data model](docs/data-model.md), [save format](docs/save-format.md).

The workflow in `.github/workflows/pages.yml` runs `npm ci`, `npm run check` and `npm run build`, then publishes `dist/` to GitHub Pages in a separate deploy job. It clones with plain `git clone` and checks out the exact commit, so it also works with this SHA-256 repository.

## History

FF7Remake Ledger merges three earlier sites, **ff7r-dress-tracker**, **ff7r-playlog** and **ff7r-choices**, with their full git history: each was merged in under `sites/<name>/` and then moved into place with `git mv`, so `git log --follow` on a moved file (for example `src/features/choices/planner.ts`) reaches back to its first commit in the old site.
