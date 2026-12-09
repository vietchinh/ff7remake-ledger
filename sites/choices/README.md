# ff7r-choices

**Live page:** https://vietchinh.github.io/ff7r-choices/

**Also:** [Dress Tracker](https://github.com/vietchinh/ff7r-dress-tracker) · [Play Log](https://github.com/vietchinh/ff7r-playlog)

A static web page that reads a FINAL FANTASY VII REMAKE INTERGRADE (PC) save file in your browser and lists the choices you made, chapter by chapter: story answers, odd jobs, minigame results and relationship scenes. The file is never uploaded or edited.

> **Spoiler warning:** the page itself only shows what your save has reached, but this README names chapters, scenes and odd jobs from the whole game.

## Spoiler rules
- Optional: the "Show chapters ahead of you too" switch (off by default, for trophy hunting) lists every mapped chapter and choice; anything not reached yet is marked "Not reached".
- Chapters you haven't reached are left out entirely.
- Inside a chapter, only scenes you've played appear.
- Nothing hints that more exists: no totals, no "N more", no placeholders, and no note mentions a later event.
- A choice you've reached lists all its answers, with yours in bold (for example "Something refined / **Something… sporty?** / Something exotic?"). This is an experiment; feedback welcome.

## What's covered so far
| Chapter | Entries |
|---|---|
| 1 The Destruction of Mako Reactor 1 | Bomb timer (20 or 30 minutes) |
| 3 Home Sweet Slum | Tifa's "Alone at Last" answer (only once every Chapter 3 odd job is cleared, since the scene needs that); odd jobs Rat Problem, Nuisance in the Factory, Chadley's Report, On the Prowl, Just Flew in from the Graveyard, Lost Friends |
| 7 A Trap Is Sprung | Which Airbuster parts the keycards removed most (AI programming cores / Big Bomber shells / M-units / a tie) |
| 8 Budding Bodyguard | Odd jobs (done / missed / not finished); which flowers the Leaf House mural was made from (yellow / white / green); how much Aerith saw Cloud help out (rank C / B / A) |
| 9 The Town That Never Sleeps | Sam's or Madam M's route |
| 10 Rough Waters | Who Cloud checked on first in the sewers (Tifa / Aerith) |
| 14 In Search of Hope | Odd jobs Chocobo Search, Wavering Heart, The Power of Music, Secret Medicine; each pull-up level, once won; who joined Cloud on the sleepless night |

Entries are added only when at least two of these agree on what a flag means: the game's own data (flag tables, text, rule tables), at least two guides, and the flags' behaviour across real saves (exactly one answer set, only after the chapter). Anything uncertain stays out (for example the Chapter 2 flower purchase, the Chapter 3 drink, the individual Wall Market answers and the Chapter 16 stairs or elevator, for which no reliable flag was found).

## How it works
The game keeps its story progress as a bitfield of "story flags" at save offset `0x42780` (flag *n* is bit `n % 8` of byte `0x42780 + n/8`). The flag numbers come from the game's StoryFlag table, read from the running game's memory. See [docs/save-format.md](docs/save-format.md).

- A chapter counts as reached when its per-chapter "visited" flag is set, or once the game has been finished (Chapter Select is only available then).
- Flags that belong to one chapter are written into the save when you finish that chapter, so some choices from the chapter you're playing show up only after you clear it, and the page says so. A few flags (such as the Chapter 14 night scene) are written straight away.
- After a Chapter Select replay, the save holds the latest answer recorded for each choice, and that's what the page shows. A replay replaces only that chapter's record (seen across the author's saves: Chapter 8 odd jobs went 6 → 5 → 2 over three replays, the Chapter 7 Airbuster answer flipped back and forth), so chapters can come from different playthroughs. Starting a replay also resets parts of that chapter's record until it's finished.
- Chapter 14 after the ending: the page shows who would visit *if you played Chapter 14 now* (the rule applied to the save's current counts), the game's own route record as a check (flags 6241 Aerith / 6242 Barret / 6243 Tifa; the game refreshes it as the counts change, e.g. a save mid-Chapter 10 already showed Barret right after a Chapter 3 replay), and a planner: for each other visitor, the fewest Chapter Select replays of Chapters 3, 8 and 10 that get them, with how many odd jobs to clear.
- Odd-job titles for Chapter 8, and Rat Problem / Nuisance in the Factory in Chapter 3, were read from the game's own text. The other Chapter 3 and Chapter 14 jobs were matched by unique details in their flags (the keycard, the cats, Chadley, the chocobos, the pull-up contest, the jukebox, the medicine ingredients) and checked against the guides below.

Only bit numbers and our own descriptions are published. Internal flag names are not.

### Sources
- [RPG Site: Final Fantasy VII Remake side quests guide](https://www.rpgsite.net/feature/9640-final-fantasy-vii-remake-quests-guide-complete-side-quest-walkthroughs-rewards) (quest lists, Sam / Madam M routes)
- [Gamepressure: list of all quests](https://www.gamepressure.com/final-fantasy-vii-remake/list-of-all-quests/z2d28d)
- [RPG Site: choices guide](https://www.rpgsite.net/feature/9642-final-fantasy-vii-remake-choices-guide-consequences-for-every-branching-choice-decision), [Fextralife walkthrough](https://finalfantasy7remake.wiki.fextralife.com/Walkthrough) and [PowerPyx walkthroughs](https://www.powerpyx.com/final-fantasy-vii-remake-wiki-strategy-guide/) (bomb timer lengths, the Leaf House mural, the Chapter 10 sewer scene); Fextralife and GameWith on the Chapter 7 keycard consoles (each removes one Airbuster part: AI programming core, Big Bomber shells or M-units)
- Chapter 14 night visit: the rule is read from the game's own data (it counts cleared odd jobs for Tifa in Chapter 3 and Aerith in Chapter 8; the Chapter 10 sewer pick breaks ties). It disagrees with guides that say the flowers, the drink or Wall Market answers count. For comparison: [GameSpot](https://www.gamespot.com/articles/ff7-remake-chapter-14-resolution-guide-how-to-unlo/1100-6476150/), [RPG Site](https://www.rpgsite.net/feature/9642-final-fantasy-vii-remake-choices-guide-consequences-for-every-branching-choice-decision), [Inverse](https://www.inverse.com/gaming/final-fantasy-7-remake-chapter-14-resolutions-cutscenes-date-affection).
- Dress choices: [IGN](https://www.ign.com/articles/ff7-remake-dress-guide-how-to-get-all-dresses), the [Final Fantasy Wiki](https://finalfantasy.fandom.com/wiki/Dress_mechanics_(VII_Remake)), the [Fextralife wiki](https://finalfantasy7remake.wiki.fextralife.com/Outfits) (as in [ff7r-dress-tracker](https://github.com/vietchinh/ff7r-dress-tracker))

## Privacy
The save is read into memory with `File.arrayBuffer()` and never stored or sent anywhere. The Content-Security-Policy allows scripts and styles only from the site itself and blocks all network requests from the page (`connect-src 'none'`). The data ships as ES modules because the policy also blocks `fetch`. A headless-Chromium test confirmed that `fetch`, `sendBeacon`, image beacons and injected scripts are blocked.

## Development
```
npm ci             # TypeScript, ESLint, Tailwind CSS 4 + daisyUI 5 (all build-time only)
npm run check      # typecheck (tsc --noEmit) + lint (ESLint, zero warnings) + unit tests
npm test           # unit tests with synthetic saves (spoiler hiding, marking), plus the rendered page text;
                   # runs the .ts files directly (Node 22.18+); FF7R_SAVE_DIR=<folder> npm test also checks your newest real save
npm run build      # -> dist/ (what GitHub Pages serves): minified app.css, index.html and src/**/*.js (tsc, then esbuild per file)
```
The code is TypeScript (strict, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`), using only syntax Node can strip, so tests and scripts need no build. `tsconfig.json` typechecks everything; `tsconfig.build.json` compiles `src/` to the plain ES modules the browser loads. ESLint (`eslint.config.js`) uses typescript-eslint's strict and stylistic type-checked presets and unicorn's recommended rules.

Code layout: `src/save-format.ts` (save layout and progress flags), `src/data/catalogue.ts` (the choice catalogue, as data), `src/choice-report.ts` (pure: bytes to report, including the spoiler rules), `src/chapter14-planner.ts` (pure: the Chapter 14 visitor rule and the replay planner), `src/view.ts` (report to DOM nodes), `src/main.ts` (events and file reading only), `src/app.css` (Material 3 colour roles as daisyUI themes).

Developer documentation with UML diagrams (modules, load and render sequence, the spoiler gate, the Chapter 14 rule and planner, the data model, save format) is in [docs/](docs/README.md): [architecture](docs/architecture.md), [data flow](docs/data-flow.md), [data model](docs/data-model.md), [save format](docs/save-format.md).

### Deploying
1. Create an empty GitHub repository named `ff7r-choices` (SHA-256 object format, to match this local repo).
2. In the repository settings: **Pages → Build and deployment → Source: GitHub Actions**.
3. `git remote add origin <url>` and `git push -u origin main`. The workflow in `.github/workflows/pages.yml` typechecks, lints, tests, builds and deploys.

Licensed under GPL-3.0. Unofficial fan tool, not affiliated with Square Enix.
