# FF7R Play Log

**Live page:** https://vietchinh.github.io/ff7r-playlog/

**Also:** [Dress Tracker](https://github.com/vietchinh/ff7r-dress-tracker) · [Choices](https://github.com/vietchinh/ff7r-choices)

Recreates the in-game **Play Log** of FINAL FANTASY VII REMAKE INTERGRADE (PC) from a save file, and shows what you're still missing. Everything runs in your browser and the save is never uploaded.

All 15 rows of the main game's Play Log are shown, in the game's order, with the same `done/total` the game shows. Each row was checked against the values the in-game Play Log rendered for a real save (2026-12-08). The INTERmission rows (Fort Condor, Happy Turtle flyers) are not decoded yet: a save with no main-game "chapter started" flag (800–817) whose area byte (`0x28`) is 20 or more (the Chapter table's INTERmission rows; unverified, no INTERmission save has been seen) gets an "INTERmission saves aren't supported yet" notice instead of rows. Saves whose format version (uint32 at `0x20`) isn't 7 are rejected, as the game ignores their progress.

## How the rows are read
Story flag *n* is bit `n % 8` of byte `0x42780 + n/8`. The inventory starts at `0x34dd0`: 0x800 entries of 0x18 bytes, item ID (uint32) at +8 and count (uint32) at +0xc.

| # | Play Log row | Save data | Details shown |
|---|---|---|---|
| 000 | Battle Intel Reports Completed | story flags `stfBattleReport_Clear_01..20` (8101–8120) | missing reports with the game's own condition text |
| 001 | Colosseum Challenges Completed | `Colosseum` table rows for Corneo's Colosseum (venue 0): `stfCOLxx_Clear` flags | missing courses |
| 002 | Shinra Combat Simulation Battles Completed | same table, venue 1 (Chadley's simulator), INTERmission-only courses excluded | missing battles |
| 003 | Odd Jobs Completed | 26 `*_Clear_1st` flags (7069–7074, 7284–7289, 7394–7398, 7530–7538) | missing jobs with chapter |
| 004 | Enemy Intel Collected | bit `0x01` of the record at `0x42f94 + index × 8` for each of the 115 counted EnemyBook entries (`src/data/enemy-book.ts`) | missing enemies with Enemy Intel number and areas |
| 005 | Enemies Assessed | bit `0x02` of the same records | same |
| – | Battle Log | same record: uint32 flags (Assessed `0x2`, Staggered `0x20`, Weakness Exploited any of `0xfffc0`, Struck by Limit Break `0x100000`, Part Crippled `0x200000`, Skill Learned `0x400000`) + uint32 Number Defeated. Checked against 5 in-game screens. | per-enemy table |
| 006 | Enemy Skills Learned | the learned-skill list at `0x425f0` (up to 100 × uint32, ends at the first 0) contains each skill's ID | all 4 with how to learn |
| 007 | Manuscripts Obtained | quantity held of item IDs 316–329, 331–344, 346–359, 361–374 (14 volumes per character), summed as the game does; owner from the Item row's category byte | missing volumes with owner |
| 008 | Music Discs Collected | inventory holds the 31 jukebox disc item IDs (`src/data/music-discs.ts`) | missing discs with jukebox number |
| 009 | Weapon Abilities Learned | `stf_AbilityLearning_*` flags of the 24 weapons (50–55, 60–65, 70–75, 80–85) | missing weapons with the game's mastery condition |
| 010–012 | Cloud's / Tifa's / Aerith's Dresses Obtained | `stfSeeChangeCloth_00..08` (150–158), interleaved Cloud/Tifa/Aerith | all 3 dresses with requirements |
| 013 | Chapter 14 Resolutions Witnessed | `stfStory110_SLU5A_{Tifa,Barret,Aerith}RootClear` (6244–6246) | all 3 |
| 014 | Chapters Cleared on Hard Difficulty | `stfHardModeClear_01..18` (102–119) | missing chapters with title |

The row lists come from the game's own data tables (BattleReport, Colosseum, Item, Equipment, Chapter, and the Play Log code's odd-job and jukebox lists), read from game memory; see `~/ff7r-research/PLAYLOG-SITE.md`. The generators are `tools/gen_playlog_data.py` (needs the game running) and `tools/emit_playlog_js.py` there.

## Names and hints
Names, battle-report conditions (with the required counts from the game's report objects), weapon mastery conditions, odd-job titles and Colosseum course titles are the game's own English text, read from its localisation table. Exceptions:
- Battle Intel Report 2's condition was not resolvable by key. Its text was found among the other conditions in memory and fits the report's 3 × 3 progress counters.
- Chapter titles are the game's text, numbered as in the chapter select (the game's title keys for Chapters 8–13 are numbered one higher, and Chapter 14 uses `chapter_title_0014_02`).

Enemy names come with their in-game Enemy Intel number (`src/data/enemy-names-en.ts`). Exceptions checked against [Gamer Guides' Enemy Intel list](https://www.gamerguides.com/final-fantasy-vii-remake-intergrade/guide/enemy-intel/original): Flametrooper (unreadable in memory) and Butch/Burke (told apart by their descriptions). Areas encountered come from [GameWith's enemy list](https://gamewith.net/ff7/article/show/18089), cross-checked against 5 in-game Enemy Intel screens and [Samurai Gamers](https://samurai-gamers.com/final-fantasy-7-remake/enemy-list/).

"How to get" hints are only shown where at least two guides agree:
- Enemy skills: RPGSite, PowerPyx, GameRant, Inverse, Game8, GameWith, Fextralife.
- Music discs and manuscripts: [PowerPyx discs](https://www.powerpyx.com/final-fantasy-7-vii-remake-all-music-disc-locations/) + [Samurai Gamers discs](https://samurai-gamers.com/final-fantasy-7-remake/music-disc-locations/); [PowerPyx manuscripts](https://www.powerpyx.com/final-fantasy-7-vii-remake-all-manuscript-locations/) + [Samurai Gamers manuscripts](https://samurai-gamers.com/final-fantasy-7-remake/all-manuscript-locations). Volumes IV–XIV are Hard mode only.
- Weapons and their ability names: [PowerPyx](https://www.powerpyx.com/final-fantasy-7-vii-remake-all-weapon-locations-weapon-abilities/) + [Samurai Gamers](https://samurai-gamers.com/final-fantasy-7-remake/weapon-list-4/) ([Fextralife](https://finalfantasy7remake.wiki.fextralife.com/Weapon+Abilities) for Mythril Claws and Arcane Scepter).
- Shinra Combat Simulator unlocks: [RPGSite](https://www.rpgsite.net/feature/9678-final-fantasy-vii-remake-combat-simulator-guide-rewards-and-strategy-for-all-battle-trials), [Inverse](https://www.inverse.com/gaming/ff7-remake-shinra-combat-simulator-challenges-rewards-guide), Samurai Gamers, Fextralife, [Gamer Guides](https://www.gamerguides.com/final-fantasy-vii-remake-intergrade/guide/side-activities/shinra-combat-simulator/intergrade-weiss-the-immaculate) (The Immaculate One, with [Samurai Gamers](https://samurai-gamers.com/final-fantasy-7-remake/how-to-unlock-weiss-boss-fight/) and [GameRant](https://gamerant.com/final-fantasy-7-remake-intergrade-how-to-beat-weiss-the-immaculate-guide/) for the main-game Chapter 17 on Hard).
- Chapter 14 resolutions (hidden affection, not the Corneo pick): [Inverse](https://www.inverse.com/gaming/final-fantasy-7-remake-chapter-14-resolutions-cutscenes-date-affection), [GameRant](https://gamerant.com/final-fantasy-7-remake-chapter-14-resolution-scene/), TechTimes.
- Dresses: as in the FF7R Dress Tracker: [IGN](https://www.ign.com/articles/ff7-remake-dress-guide-how-to-get-all-dresses), the [Final Fantasy Wiki](https://finalfantasy.fandom.com/wiki/Dress_mechanics_(VII_Remake)), [Game8](https://game8.co/games/Final-Fantasy-VII-Remake/archives/286217), the [Fextralife wiki](https://finalfantasy7remake.wiki.fextralife.com/Outfits) and PowerPyx.

## Development
See [docs/](docs/README.md) for how the page is built, with UML diagrams: components, data flow from `.sav` to HTML, the data model and the save format.

```
export PATH=~/ff7r-research/env/node/bin:$PATH
npm ci && npm run check && npm run build   # -> dist/
```
The code is TypeScript. Tests and scripts run as `.ts` directly through Node's type stripping (Node ≥ 22.18), and `npm run build` compiles `src/` with `tsc` into the plain `.js` modules the browser loads from `dist/src/`. `npm run check` runs `tsc --noEmit` (strict, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and more), ESLint (typescript-eslint strict and stylistic type-checked rules, unicorn, zero warnings) and the tests. See [docs/architecture.md](docs/architecture.md#toolchain).

Code layout: `src/save-format.ts` (save layout and small catalogues), `src/data/*.ts` (generated catalogues), `src/playlog-report.ts` (pure: bytes to report), `src/view.ts` (report to DOM nodes), `src/main.ts` (events and file reading only), `src/hints.ts` (cross-checked hints). Tests use synthetic saves, plus `tests/fixtures/real-save.json`: only the byte ranges the report reads, carved from a real save (`node scripts/carve-save-fixture.ts <save>`; inventory timestamps left out), checked against the in-game Play Log values. A full save placed in `test-saves/` (git-ignored) is also compared with the fixture.

## Deploy to GitHub Pages
The workflow `.github/workflows/pages.yml` runs `npm ci`, `npm run check` (typecheck, lint, tests) and `npm run build`, then publishes `dist/` in a separate deploy job. It clones with plain `git clone`, so it also works if the repository uses the SHA-256 object format.
1. Create an empty repository on GitHub (e.g. `ff7r-playlog`), without a README or licence, so the first push isn't rejected.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push: `git remote add origin git@github.com:<you>/ff7r-playlog.git && git push -u origin main`.
4. The **Deploy to GitHub Pages** workflow runs on every push to `main` (or by hand from the Actions tab). The page appears at `https://<you>.github.io/ff7r-playlog/`.

## Privacy
The save file is read into memory with `File.arrayBuffer()`. It is never stored or sent anywhere. The Content-Security-Policy allows scripts and styles only from the site itself (`'self'`) and blocks every network connection (`connect-src 'none'`).

Licensed under GPL-3.0. Unofficial fan tool, not affiliated with Square Enix.
