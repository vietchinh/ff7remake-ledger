# Save format (what `dress-report.ts` reads)

`ff7remakeNNN.sav` (PC, FINAL FANTASY VII REMAKE INTERGRADE) is an unencrypted 9 434 752-byte image.

| Offset | Size | Meaning |
|---|---|---|
| `0x10` | 4 | Magic `RESD` (repeated 4×) |
| `0x28` | 1 | Not a reliable chapter: it tracks where the save was made. It equals chapter − 1 in most places, but 31 saves showed Chapters 8, 9 and a replayed 14 all at `8` and Chapters 16–18 all at `16`. The chapter being played is read from story flags 800–817 instead (chapter *n* = 799 + *n*, set only for the current chapter, Chapter Select replays included); this byte is only the fallback. |
| `0x42780` | ~2 KB | Story-flag bitfield. Flag *n* is byte `0x42780 + n/8`, bit `n % 8` |
| `+0x77d330` | — | A second copy of the whole layout: the chapter-select snapshot, updated when a chapter is cleared. The tool reads the live copy, which is what the in-game Play Log shows. |

## Dress flags

The in-game **Play Log** rows "Cloud's/Tifa's/Aerith's Dresses Obtained" look up the `PlayerTable` rows `pt_Cloud`, `pt_Tifa` and `pt_Aerith`. Each row lists three story flags, and the screen shows `<set>/<listed>`.

| Flag | Bit | Byte · bit | Character | Dress slot |
|---|---|---|---|---|
| `stfSeeChangeCloth_00` | 150 | `0x42792` · 6 | Cloud | 1 |
| `stfSeeChangeCloth_01` | 151 | `0x42792` · 7 | Tifa | 1 |
| `stfSeeChangeCloth_02` | 152 | `0x42793` · 0 | Aerith | 1 |
| `stfSeeChangeCloth_03` | 153 | `0x42793` · 1 | Cloud | 2 |
| `stfSeeChangeCloth_04` | 154 | `0x42793` · 2 | Tifa | 2 |
| `stfSeeChangeCloth_05` | 155 | `0x42793` · 3 | Aerith | 2 |
| `stfSeeChangeCloth_06` | 156 | `0x42793` · 4 | Cloud | 3 |
| `stfSeeChangeCloth_07` | 157 | `0x42793` · 5 | Tifa | 3 |
| `stfSeeChangeCloth_08` | 158 | `0x42793` · 6 | Aerith | 3 |

These are `Chapt_None` flags. Chapter Select and new playthroughs never clear them.

## Current-run choice flags

| Flags | Bits | Leads to |
|---|---|---|
| `stf030_SLUM7_Tifa_Costume1/2/3` | 7062 / 7063 / 7064 | Tifa dress 1 / 2 / 3 (Chapter 3 "Alone at Last" answer: Something refined / sporty / exotic. Refined was called Mature before Intergrade and is the default if the event is skipped) |
| `stf080_AerithDressRankC/B/A` | 5824 / 5825 / 5826 | Aerith dress 1 / 2 / 3 |

These are chapter-scoped. While you're playing the chapter, the game keeps them in a separate working bitfield. They're written into the bitfield at `0x42780` when the chapter is cleared, so a save only shows a new choice after that.

## How this was found

The pak files' index is AES-encrypted and the key isn't stored in the exe, so the game data couldn't be unpacked. Instead:

1. The game was run, and its name table was read from process memory (FF7R uses a compact name pool).
2. The Play Log row handlers in the exe were disassembled. They call a "count set flags in this `PlayerTable` row" helper.
3. The `PlayerTable` rows gave the flag names `stfSeeChangeCloth_00…08`, and the `StoryFlag` table gave each name's bit index.
4. The "is story flag set" function tests `GameInstance + 0x880 + 0x42770`. Matching that memory against the save placed the bitfield at file offset `0x42780`.
5. The result was checked against 34 saves spanning two playthroughs and against the live Play Log (2/3, 2/3, 2/3).
