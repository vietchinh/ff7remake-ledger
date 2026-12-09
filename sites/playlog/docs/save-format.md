# Save format (what `playlog-report.ts` reads)

`ff7remake0NN.sav` (PC, FINAL FANTASY VII REMAKE INTERGRADE) is an unencrypted 9 434 752-byte image. All multi-byte values are little-endian. Every offset below is in `SAVE_LAYOUT` (`src/save-format.ts`); nothing else in the file is read.

| Offset | Size | Meaning |
|---|---|---|
| `0x10` | 4 | Magic `RESD`. Together with the file size, this tells a slot save from `ff7remakecommon.sav` / `ff7remakedevice.sav` |
| `0x20` | 4 | Save format version. Only 7 is accepted: the game's own flag reader returns "not set" for every flag of any other version |
| `0x28` | 1 | Not a reliable chapter: it tracks where the save was made. It equals chapter − 1 in most places, but 31 saves showed Chapters 8, 9 and a replayed 14 all at `8` and Chapters 16–18 all at `16`. The chapter being played is read from story flags 800–817 instead (chapter *n* = 799 + *n*, set only for the current chapter, Chapter Select replays included); this byte is only the fallback. `20` and above are not main-game chapters; the site treats them as INTERmission saves |
| `0x34dd0` | 0x800 × 0x18 | Inventory. Per entry: item ID (uint32) at `+0x8`, count (uint32) at `+0xc`. The same ID can appear in several entries; counts are summed |
| `0x425f0` | up to 100 × 4 | Learned enemy-skill IDs (uint32), ending at the first 0 |
| `0x42780` | ~2 KB | Story-flag bitfield. Flag *n* is byte `0x42780 + n/8`, bit `n % 8` |
| `0x42f94` | 8 per enemy | Enemy records, one per enemy book index: uint32 flags, then uint32 number defeated |

## Story flags per Play Log row

The flag numbers come from the catalogues in `src/data/` and `src/save-format.ts`.

| # | Row | Flags | Count |
|---|---|---|---|
| 000 | Battle Intel Reports Completed | 8101–8120, report *n* = 8100 + *n* | 20 |
| 001 | Colosseum Challenges Completed | 2350–2383 (Corneo's Colosseum courses of the shared course table) | 11 |
| 002 | Shinra Combat Simulation Battles Completed | Chadley's courses of the same table, 712 and 2352–2386; the three INTERmission-only courses (11300–11302) are left out | 15 |
| 003 | Odd Jobs Completed | 7069–7074, 7284–7289, 7394–7398, 7530–7538 | 26 |
| 009 | Weapon Abilities Learned | 50–55 Cloud, 60–65 Barret, 70–75 Tifa, 80–85 Aerith | 24 |
| 010–012 | Cloud's / Tifa's / Aerith's Dresses Obtained | 150–158: flag `150 + 3 × slot + column`, column 0 Cloud, 1 Tifa, 2 Aerith | 3 + 3 + 3 |
| 013 | Chapter 14 Resolutions Witnessed | 6244 Tifa, 6245 Barret, 6246 Aerith | 3 |
| 014 | Chapters Cleared on Hard Difficulty | 102–119, chapter *n* = 101 + *n* | 18 |
| – | (chapter label) Chapter being played | 800–817, chapter *n* = 799 + *n*; only the current chapter's flag is set, Chapter Select replays included | – |

## Inventory rows

| # | Row | Item IDs | Count |
|---|---|---|---|
| 007 | Manuscripts Obtained | 316–329 Cloud, 331–344 Barret, 346–359 Tifa, 361–374 Aerith | 56 |
| 008 | Music Discs Collected | 31 jukebox disc IDs between 257 and 303 (`src/data/music-discs.ts`) | 31 |

An item counts once its summed count is above 0. The Manuscripts row is the exception: like the game, its `done` adds up the quantities held, so a duplicate volume counts twice.

## Enemy records

Rows 004 and 005 and the Battle Log read the 115 records listed in `src/data/enemy-book.ts` (record indices 7–990). Record *i* starts at `0x42f94 + 8 × i`.

| Bits of the flags word | Mask | Meaning |
|---|---|---|
| 0 | `0x01` | Enemy Intel collected (row 004) |
| 1 | `0x02` | Assessed (row 005, Battle Log "Assessed") |
| 5 | `0x20` | Staggered |
| 6–19 | `0xfffc0` | Weakness exploited: any of these bits, one per weakness type |
| 20 | `0x100000` | Struck by Limit Break |
| 21 | `0x200000` | Part crippled |
| 22 | `0x400000` | Skill learned |

The second uint32 of the record is the Battle Log's "Number Defeated".

## Enemy skills

Row 006 checks whether each of the four skill IDs in `ENEMY_SKILLS` (554509, 785011, 1728964, 1735903) appears in the list at `0x425f0`.

## How this was found

The game's data archives couldn't be unpacked, so the layout was worked out from the running game instead:

1. The Play Log screen's code was disassembled to see which counters each of its 15 rows calls.
2. Those counters lead to the game's data tables (battle reports, courses, odd jobs, items, weapons, chapters, enemy book), which were read from process memory to get each row's flag numbers or item IDs.
3. The game's "is this flag set" function reads a bitfield in memory; matching that memory against a save file placed it at `0x42780`. The other offsets in the table were confirmed against saves whose in-game values were known (step 4).
4. Every row was checked against the numbers the in-game Play Log screen showed for a real save, and the enemy record bits against five in-game Enemy Intel battle logs. `tests/real-save.test.ts` keeps that check.
