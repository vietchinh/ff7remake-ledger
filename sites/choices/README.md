# ff7r-choices

A static web page that reads a FINAL FANTASY VII REMAKE INTERGRADE (PC) save file in your browser and lists the choices you made, chapter by chapter: story answers, odd jobs, minigame results, relationship scenes and the choices that decide the Wall Market dresses. The file is never uploaded or edited.

## Spoiler rules
- Chapters you haven't reached are left out entirely.
- Inside a chapter, only scenes you've played appear.
- Nothing hints that more exists: no totals, no "N more", no placeholders.
- A choice you've reached lists all its answers, with yours in bold (for example "Something refined / **Something… sporty?** / Something exotic?"). This is an experiment; feedback welcome.

## What's covered so far
| Chapter | Entries |
|---|---|
| 3 Home Sweet Slum | Tifa's "Alone at Last" answer; odd jobs Chadley's Report, On the Prowl, Just Flew in from the Graveyard, Lost Friends |
| 8 Budding Bodyguard | All six odd jobs (done / missed / not finished); Aerith's dress rank |
| 9 The Town That Never Sleeps | Sam's or Madam M's route |
| 14 In Search of Hope | Odd jobs Chocobo Search, Wavering Heart, The Power of Music, Secret Medicine; pull-up levels won; who joined Cloud on the sleepless night |

Entries are added only when both the game data and at least two guides agree on what a flag means. Anything uncertain stays out.

## How it works
The game keeps its story progress as a bitfield of "story flags" at save offset `0x42780` (flag *n* is bit `n % 8` of byte `0x42780 + n/8`). The flag numbers come from the game's StoryFlag table, read from the running game's memory. See [docs/save-format.md](docs/save-format.md).

- A chapter counts as reached when its per-chapter "visited" flag is set, or once the game has been finished (Chapter Select is only available then).
- Flags that belong to one chapter are written into the save when you finish that chapter. Choices from the chapter you're playing therefore show up after you clear it, and the page says so.
- Odd-job titles for Chapters 8 and 9 were read from the game's own text. Chapter 3 and 14 jobs were matched by unique details in their flags (the keycard, the cats, Chadley, the chocobos, the pull-up contest, the jukebox, the medicine ingredients) and checked against the guides below.

Only bit numbers and our own descriptions are published. Internal flag names are not.

### Sources
- [RPG Site: Final Fantasy VII Remake side quests guide](https://www.rpgsite.net/feature/9640-final-fantasy-vii-remake-quests-guide-complete-side-quest-walkthroughs-rewards) (quest lists, Sam / Madam M routes)
- [Gamepressure: list of all quests](https://www.gamepressure.com/final-fantasy-vii-remake/list-of-all-quests/z2d28d)
- [GameSpot: Chapter 14 resolution guide](https://www.gamespot.com/articles/ff7-remake-chapter-14-resolution-guide-how-to-unlo/1100-6476150/) and [Inverse: Chapter 14 resolutions](https://www.inverse.com/gaming/final-fantasy-7-remake-chapter-14-resolutions-cutscenes-date-affection) (the night-time scene)
- Dress choices: [IGN](https://www.ign.com/articles/ff7-remake-dress-guide-how-to-get-all-dresses), the [Final Fantasy Wiki](https://finalfantasy.fandom.com/wiki/Dress_mechanics_(VII_Remake)), the [Fextralife wiki](https://finalfantasy7remake.wiki.fextralife.com/Outfits) (as in [ff7r-dress-tracker](https://github.com/vietchinh/ff7r-dress-tracker))

## Privacy
The save is read into memory with `File.arrayBuffer()` and never stored or sent anywhere. The Content-Security-Policy allows scripts and styles only from the site itself and blocks every network connection (`connect-src 'none'`). The data ships as ES modules because the policy also blocks `fetch`. A headless-Chromium test confirmed that `fetch`, `sendBeacon`, image beacons and injected scripts are blocked.

## Development
```
npm ci          # Tailwind CSS 4 + daisyUI 5 (build-time only)
npm test        # unit tests with synthetic saves (spoiler hiding, marking)
npm run build   # -> dist/ (what GitHub Pages serves)
```
Code layout: `src/save-format.js` (save layout and progress flags), `src/data/catalogue.js` (the choice catalogue, as data), `src/choice-report.js` (pure: bytes to report, including the spoiler rules), `src/view.js` (report to DOM nodes), `src/main.js` (events and file reading only), `src/app.css` (Material 3 colour roles as daisyUI themes).

### Deploying
1. Create an empty GitHub repository named `ff7r-choices` (SHA-256 object format, to match this local repo).
2. In the repository settings: **Pages → Build and deployment → Source: GitHub Actions**.
3. `git remote add origin <url>` and `git push -u origin main`. The workflow in `.github/workflows/pages.yml` tests, builds and deploys.

Licensed under GPL-3.0. Unofficial fan tool, not affiliated with Square Enix.
