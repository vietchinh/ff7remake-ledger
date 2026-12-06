# FF7R Play Log

Recreates the in-game **Play Log** of FINAL FANTASY VII REMAKE INTERGRADE (PC) from a save file, and shows what you're still missing. Everything runs in your browser and the save is never uploaded.

**Rows so far:** Enemy Intel Collected, Enemies Assessed, Enemy Skills Learned. Each was checked against the in-game Play Log.

## How the rows are read
| Play Log row | Save data |
|---|---|
| Enemy Intel Collected | bit `0x01` of the record at `0x42f94 + index × 8` for each of the 115 counted EnemyBook entries (`src/data/enemy-book.js`) |
| Enemies Assessed | bit `0x02` of the same records |
| Enemy Intel battle log | same record: uint32 flags (Assessed `0x2`, Staggered `0x20`, Weakness Exploited any of `0xfffc0`, Struck by Limit Break `0x100000`, Part Crippled `0x200000`, Skill Learned `0x400000`) + uint32 Number Defeated. Checked against 5 in-game screens. |
| Enemy Skills Learned | the learned-skill list at `0x425f0` (up to 100 × uint32, ends at the first 0) contains each skill's ID |

Enemy names are the game's own English names, read from its localisation table, with the in-game Enemy Intel number (`src/data/enemy-names-en.js`). Exceptions checked against [Gamer Guides' Enemy Intel list](https://www.gamerguides.com/final-fantasy-vii-remake-intergrade/guide/enemy-intel/original): Flametrooper (unreadable in memory) and Butch/Burke (told apart by their descriptions). The skill names and descriptions are the game's own text. "How to learn" hints come from guides (RPGSite, PowerPyx, GameRant, Inverse, Game8, GameWith, Fextralife).

Areas encountered come from [GameWith's enemy list](https://gamewith.net/ff7/article/show/18089). They were cross-checked against 5 in-game Enemy Intel screens and [Samurai Gamers](https://samurai-gamers.com/final-fantasy-7-remake/enemy-list/), and all agree.

## Development
```
export PATH=~/ff7r-research/env/node/bin:$PATH
npm ci && npm test && npm run build   # -> dist/
```
Research notes and the extraction recipe for more rows: `~/ff7r-research/PLAYLOG-SITE.md`.

Unofficial fan tool, not affiliated with Square Enix.
