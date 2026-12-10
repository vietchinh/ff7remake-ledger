# Save format (what the app reads)

> **Spoiler warning:** this document covers events from the whole game.

`ff7remake0NN.sav` (PC, FINAL FANTASY VII REMAKE INTERGRADE) is an unencrypted 9 434 752-byte image. All multi-byte values are little-endian. The shared offsets are `SAVE_LAYOUT` in `src/core/save-format.ts`; offsets only the Play Log reads are `PLAYLOG_LAYOUT` in `src/features/playlog/catalogue.ts`. Nothing else in the file is read.

| Offset | Size | Meaning | Read by |
|---|---|---|---|
| `0x10` | 4 | Magic `RESD` (repeated 4×). Together with the file size, this tells a slot save from `ff7remakecommon.sav` / `ff7remakedevice.sav` (1 056 bytes each) | core |
| `0x20` | 4 | Save format version (uint32). Only 7 is accepted: the game's own flag reader returns "not set" for every flag of any other version | core |
| `0x28` | 1 | Not a reliable chapter: it tracks where the save was made (see below). Only the chapter fallback, and the INTERmission check | core |
| `0x34dd0` | 0x800 × 0x18 | Inventory. Per entry: item ID (uint32) at `+0x8`, count (uint32) at `+0xc`. The same ID can appear in several entries; counts are summed | Play Log |
| `0x349d0` | 4 each | The game's small table of saved integer variables (see below); not read | – |
| `0x425f0` | up to 100 × 4 | Learned enemy-skill IDs (uint32), ending at the first 0 | Play Log |
| `0x42780` | ~2 KB | Story-flag bitfield. Flag *n* is byte `0x42780 + n/8`, bit `n % 8` | core, every tab |
| `0x42f94` | 8 per enemy | Enemy records, one per enemy book index: uint32 flags, then uint32 number defeated | Play Log |
| `+0x77d330` | – | A second copy of the whole layout: the Chapter Select snapshot, updated when a chapter is cleared. The app reads the live copy, which is what the in-game Play Log shows | – |

`requireSlotSave` (`src/core/save.ts`) checks the size, the magic and the version before anything else is read, for every tab. (The dress tracker and the choice map used to skip the version check; the Play Log and the game itself always made it.)

## The area byte at `0x28` (a correction)

Earlier notes read byte `0x28` as "chapter − 1". It isn't: it follows *where* the save was made. It equals chapter − 1 in most places, but 31 saves showed Chapters 8, 9 and a replayed 14 all at `8`, Chapters 16–18 all at `16`, and Chapter Select never changing it on its own. So the chapter being played is read from the "chapter started" story flags 800–817 (below); this byte is only the fallback (`currentChapter`), and `20` and above (with no chapter-started flag) is treated as an INTERmission save. The INTERmission values come from the game's Chapter table only (its INTERmission rows have ids 22 / 23, i.e. bytes 21 / 22); no INTERmission save has been seen yet.

## Progress flags (core)

| Bits | Meaning |
|---|---|
| 800–817 | "Chapter *n* started" (*n* = bit − 799): only the chapter being played is set, Chapter Select replays included. Through `currentChapter` (with the area-byte fallback): the page shell's chapter badge, the Choices "you're in Chapter n" note and the spoiler gate's chapter cap |
| 850–867 | "Chapter *n* visited": every chapter up to the current one on this timeline. Chapter Select rewinds these to the replayed chapter. Not read by the app (the spoiler gate uses the current chapter instead) |
| 1010 | The game has been finished (permanent). Chapter Select requires it. Choices reads it for the replay planner and notes; it does not lift the spoiler gate's chapter cap |

## Chapter-scoped flags

Most choice flags belong to one chapter. While you play that chapter they live in a separate working area, and they are written into the bitfield when the chapter is cleared, so a save only shows a new choice after that. Chapter Select does not erase other chapters' flags, so a save always holds the latest finished run of every chapter.

This was checked against 34 saves from two playthroughs: a chapter's flag count stays at zero until the save after its clear, and a Chapter 3 replay save still holds all later chapters' flags.

## Play Log rows

The flag numbers and item IDs come from the catalogues in `src/features/playlog/`.

| # | Row | Save data | Count |
|---|---|---|---|
| 000 | Battle Intel Reports Completed | story flags 8101–8120, report *n* = 8100 + *n* | 20 |
| 001 | Colosseum Challenges Completed | story flags 2350–2383 (Corneo's Colosseum courses of the shared course table) | 11 |
| 002 | Shinra Combat Simulation Battles Completed | Chadley's courses of the same table, 712 and 2352–2386; the three INTERmission-only courses (11300–11302) are left out | 15 |
| 003 | Odd Jobs Completed | story flags 7069–7074, 7284–7289, 7394–7398, 7530–7538 | 26 |
| 004 | Enemy Intel Collected | bit `0x01` of each of the 115 counted enemy records | 115 |
| 005 | Enemies Assessed | bit `0x02` of the same records | 115 |
| 006 | Enemy Skills Learned | the four skill IDs (554509, 785011, 1728964, 1735903) in the list at `0x425f0` | 4 |
| 007 | Manuscripts Obtained | quantity held of item IDs 316–329 Cloud, 331–344 Barret, 346–359 Tifa, 361–374 Aerith | 56 |
| 008 | Music Discs Collected | 31 jukebox disc item IDs between 257 and 303 | 31 |
| 009 | Weapon Abilities Learned | story flags 50–55 Cloud, 60–65 Barret, 70–75 Tifa, 80–85 Aerith | 24 |
| 010–012 | Cloud's / Tifa's / Aerith's Dresses Obtained | story flags 150–158 (see Outfits) | 3 + 3 + 3 |
| 013 | Chapter 14 Resolutions Witnessed | story flags 6244 Tifa, 6245 Barret, 6246 Aerith | 3 |
| 014 | Chapters Cleared on Hard Difficulty | story flags 102–119, chapter *n* = 101 + *n* | 18 |

An item counts once its summed count is above 0. The Manuscripts row is the exception: like the game, its `done` adds up the quantities held, so a duplicate volume counts twice.

### Enemy records

Rows 004 and 005 and the Battle Log read the 115 records listed in `src/features/playlog/data/enemy-book.ts` (record indices 7–990). Record *i* starts at `0x42f94 + 8 × i`.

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

## Outfits (the Wall Market dresses)

The in-game Play Log rows "Cloud's / Tifa's / Aerith's Dresses Obtained" each count three story flags. The nine flags are permanent: Chapter Select and new playthroughs never clear them. Flag = `150 + 3 × slot + column`.

| Bit | Byte · bit | Character | Dress slot |
|---|---|---|---|
| 150 | `0x42792` · 6 | Cloud | 1 |
| 151 | `0x42792` · 7 | Tifa | 1 |
| 152 | `0x42793` · 0 | Aerith | 1 |
| 153 | `0x42793` · 1 | Cloud | 2 |
| 154 | `0x42793` · 2 | Tifa | 2 |
| 155 | `0x42793` · 3 | Aerith | 2 |
| 156 | `0x42793` · 4 | Cloud | 3 |
| 157 | `0x42793` · 5 | Tifa | 3 |
| 158 | `0x42793` · 6 | Aerith | 3 |

What the current playthrough will give (chapter-scoped, so a new answer shows only after its chapter is cleared):

| Bits | Leads to |
|---|---|
| 7062 / 7063 / 7064 | Tifa dress 1 / 2 / 3 (Chapter 3 "Alone at Last" answer: Something refined / sporty / exotic. Refined was called Mature before Intergrade and is the default if the event is skipped) |
| 5824 / 5825 / 5826 | Aerith dress 1 / 2 / 3 (her Chapter 8 rank C / B / A) |

Cloud's dress is decided in Chapter 9 itself by which side-quest set is finished, so no earlier flag predicts it.

## Choices

### Saved integer variables

Besides the flags the game keeps a few dozen named integers (minigame high scores, a few counters) at `0x349d0`: variable *i* is the little-endian int32 at `0x349d0 + 4*i`. Their index comes from the game's own variable table; the location was found from the code that reads them. Variables that belong to the chapter being played live in a working area while you play it. None of them records a dialogue answer: the Chapter 2 flower purchase, the Chapter 3 drink and the individual Wall Market answers are not in the save.

| Index | Meaning |
|---|---|
| `0x4d` | Chapter 3 odd jobs Tifa saw cleared (0–6; same as counting bits 7019–7024) |
| `0x4e` | Chapter 8 odd jobs Aerith saw cleared (0–6; same as counting bits 7203, 7208, 7213, 7218, 7223, 7228) |

The app doesn't read these: the two counts agree with the flags in every save checked.

### Choice bits

Every bit below is in the story-flag bitfield. The catalogue (`src/features/choices/catalogue.ts`) holds only these numbers and our own wording.

| Chapter | Question | Answer bits | Shown when |
|---|---|---|---|
| 1 | Bomb timer | 1024 = 20 minutes, 1025 = 30 minutes; 5098 (a Hard run's lasting result) counts as 20 minutes only when neither is set | any answer bit set |
| 3 | Tifa's "Alone at Last" question | 7062 refined, 7063 sporty, 7064 exotic | an answer bit set **and** all of 7019–7024 (every Chapter 3 odd job cleared). The game may set 7062 as a default without the scene playing |
| 7 | Airbuster parts removed most | 5650 cores, 5651 shells, 5652 M-units, 5653 a tie (exactly one is set at the clear) | any answer bit set |
| 8 | Leaf House mural flowers | 6887 yellow, 6888 white, 6889 green | any answer bit set |
| 8 | How much Aerith saw Cloud help out | 5824 rank C, 5825 rank B, 5826 rank A | any answer bit set |
| 9 | Whose favours Cloud ran around for | 6878 Sam, 6877 Madam M | any answer bit set |
| 10 | Who Cloud checked on first in the sewers | 5926 Tifa, 5925 Aerith | any answer bit set |
| 14 | Who joined Cloud on the night (several can be marked) | 6244 Tifa, 6246 Aerith, 6245 Barret: every version ever seen | any answer bit set |

A single-answer question with two answer bits set is left out rather than marking two answers.

### Odd jobs and challenges

A task is shown once any of its "offered" or "done" bits is set. Status is done, else missed, else not finished.

| Chapter | Task | Offered | Done | Missed |
|---|---|---|---|---|
| 3 | Rat Problem | 7000, 7006 | 7019 | 7025 |
| 3 | Nuisance in the Factory | 7001, 7008 | 7020 | 7026 |
| 3 | On the Prowl | 7002, 7009 | 7021 | 7027 |
| 3 | Just Flew in from the Graveyard | 7003, 7010 | 7022 | 7028 |
| 3 | Lost Friends | 7004, 7011 | 7023 | 7029 |
| 3 | Chadley's Report | 7005, 7012 | 7024 | 7030 |
| 8 | Weapons on a Rampage | 7200 | 7203 | 7204 |
| 8 | Kids on Patrol | 7205 | 7208 | 7209 |
| 8 | The Mysterious Moogle Merchant | 7210 | 7213 | 7214 |
| 8 | A Verified Hero | 7215 | 7218 | 7219 |
| 8 | The Angel of the Slums | 7220 | 7223 | 7224 |
| 8 | Paying Respects | 7225 | 7228 | 7229 |
| 14 | Chocobo Search | 7457, 7402 | 7407 | |
| 14 | Wavering Heart | 7459, 7417 | 7418 | |
| 14 | The Power of Music | 7460, 7419 | 7424 | |
| 14 | Secret Medicine | 7461, 7425 | 7430 | |
| 14 | Pull-up contest won on Easy / Normal / Hard | 7557 / 7558 / 7559 | same bit | |

Each pull-up level is its own entry, so a level never won is never named.

### The Chapter 14 visitor

The rule is read from the game's own rule tables, not from guides. The game counts cleared odd jobs and checks five rules in order; the first that matches decides:

1. Tifa's count (bits 7019–7024 set) and Aerith's count (7203, 7208, 7213, 7218, 7223, 7228 set) are both under 3 → Barret.
2. The counts are equal and Cloud checked on Aerith first in Chapter 10 (5925) → Aerith.
3. The counts are equal and Cloud checked on Tifa first (5926) → Tifa.
4. Aerith's count is higher → Aerith.
5. Anything else → Tifa.

There are no hidden points: the flowers, the drink and the Wall Market answers don't count.

| Bits | Meaning |
|---|---|
| 6241 / 6242 / 6243 | The game's own route record: Aerith / Barret / Tifa. It is the rule's result, refreshed as the counts change (a save mid-Chapter 10 already showed Barret right after a Chapter 3 replay). The Choices tab shows it as a check on the rule |
| 6244 / 6245 / 6246 | Tifa / Barret / Aerith visit seen, in any playthrough. Never cleared (also the Play Log's row 013) |

After the ending (bit 1010), Chapter Select can replay any chapter. Replaying Chapter 3 or 8 replaces that chapter's odd-job bits with the replay's, and replaying Chapter 10 records who was checked on first again. Chapter 14 then uses whatever the save holds when it starts. Seen across the author's saves: Chapter 8 odd jobs went 6 → 5 → 2 over three replays. This is what the replay planner (`src/features/choices/planner.ts`) works from.

## Cross-checks

- Chapter 8: in every save, the number of odd jobs marked done matches Aerith's dress rank (all six gives rank A; five done and one missed gives rank B; two done gives rank C).
- Chapter 9: the route flags agree with Cloud's dress flags (Sam: dress 2, Madam M: dress 3).
- Chapter 3: the "sporty" answer was watched being set in the running game.
- Dresses: checked against 34 saves spanning two playthroughs and against the live Play Log (2/3, 2/3, 2/3).
- Play Log: every row was checked against the numbers the in-game Play Log screen showed for a real save, and the enemy record bits against five in-game Enemy Intel battle logs. `tests/features/playlog/real-save.test.ts` keeps that check.

## How this was found

The game's data archives couldn't be unpacked (their index is encrypted), so the layout was worked out from the running game instead:

1. The Play Log screen's code was disassembled to see which counters each of its 15 rows calls.
2. Those counters lead to the game's data tables (battle reports, courses, odd jobs, items, weapons, chapters, enemy book, the per-character dress rows), which were read from process memory to get each row's flag numbers or item IDs, and the story-flag table gave each flag's bit number.
3. The game's "is this flag set" function reads a bitfield in memory; matching that memory against a save file placed it at `0x42780`. The other offsets were confirmed against saves whose in-game values were known.
4. The choice and progress bits were matched by their structure in the story-flag table and their behaviour across 34 saves (exactly one answer set, only after the chapter), and checked against at least two guides each.
