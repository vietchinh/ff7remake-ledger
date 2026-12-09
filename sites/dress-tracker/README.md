# ff7r-dress-tracker

**Live page:** https://vietchinh.github.io/ff7r-dress-tracker/

**Also:** [Play Log](https://github.com/vietchinh/ff7r-playlog) · [Choices](https://github.com/vietchinh/ff7r-choices)

A static web page that reads a FINAL FANTASY VII REMAKE INTERGRADE (PC) save file in your browser. It shows which of the nine Wall Market dresses you already have and which you still need. The file is never uploaded, nor edited. Just checked on the flags that claude has uncovered. Which you can read its documentation here.

## How it works
The game's **Play Log** counts nine permanent story flags, `stfSeeChangeCloth_00`–`_08`. These are story-flag bits 150–158. The story-flag bitfield starts at save offset `0x42780`, and flag *n* is bit `n % 8` of byte `0x42780 + n/8`.

| | Dress 1 | Dress 2 | Dress 3 |
|---|---|---|---|
| Cloud  | `_00` | `_03` | `_06` |
| Tifa   | `_01` | `_04` | `_07` |
| Aerith | `_02` | `_05` | `_08` |

Choices for each run:
- Tifa: `stf030_SLUM7_Tifa_Costume1/2/3` (bits 7062–7064), set by the Chapter 3 bedroom answer. Mature, Sporty and Exotic give dresses 1, 2 and 3.
- Aerith: `stf080_AerithDressRankA/B/C` (bits 5826/5825/5824), set by her Chapter 8 rank. A gives dress 3, B dress 2 and C dress 1.

Requirements shown for each dress are what these sources agree on: [IGN](https://www.ign.com/articles/ff7-remake-dress-guide-how-to-get-all-dresses), the [Final Fantasy Wiki](https://finalfantasy.fandom.com/wiki/Dress_mechanics_(VII_Remake)), [Game8](https://game8.co/games/Final-Fantasy-VII-Remake/archives/286217), the [Fextralife wiki](https://finalfantasy7remake.wiki.fextralife.com/Outfits) and PowerPyx.
- Intergrade renamed Tifa's first answer from "Mature" to "Something refined". It's also her default if "Alone at Last" is skipped.
- Aerith: 0–2 / 3–5 / all 6 Chapter 8 side quests. IGN alone says 3–4 / 5+.
- The dress slot order (1/2/3) matches Square Enix's own post-play survey numbering, cited by the Final Fantasy Wiki, and the game's internal model and mannequin names.

All of this was found by reading the game's code and its runtime data, and checked against the in-game Play Log.

## Privacy
The save file is read into memory with `File.arrayBuffer()`. It is never stored or sent anywhere. The page's Content-Security-Policy allows scripts and styles only from the site itself (`'self'`) and blocks every network connection (`connect-src 'none'`). A headless-Chromium test confirmed this: `fetch`, `sendBeacon`, image beacons and injected scripts were all blocked.

## Development
See [docs/](docs/README.md) for how the page is built, with UML diagrams: components, data flow from `.sav` to HTML, the data model and the save format.

The code is TypeScript, run and built with Node 22.18 or newer (CI uses 24). Tests and build scripts run straight from `.ts` with Node's type stripping; `tsc` compiles `src/` to the plain `.js` modules the browser loads. There is no bundler.

```
npm ci             # TypeScript, ESLint, Tailwind CSS 4 + daisyUI 5 (all build-time only)
npm run check      # typecheck + lint (zero warnings) + unit tests; CI runs this before every build
npm test           # unit tests for the pure save-parsing layer
npm run build      # -> dist/ (what GitHub Pages serves): minified app.css, index.html, src/*.js
FF7R_SAVE_DIR=/path/to/saves npm test   # also checks every real slot save in that folder (read-only)
```
Code layout: `src/save-format.ts` (save layout and dress catalogue, as data), `src/dress-report.ts` (pure: bytes to report), `src/view.ts` (report to DOM nodes), `src/main.ts` (events and file reading only), `src/app.css` (Material 3 colour roles and shapes as daisyUI themes).

Licensed under GPL-3.0. Unofficial fan tool, not affiliated with Square Enix.
