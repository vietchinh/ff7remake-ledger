# Save format (what `choice-report.ts` reads)

> **Spoiler warning:** this document covers events from the whole game.

`ff7remakeNNN.sav` is an unencrypted 9 434 752-byte image with `RESD` at `0x10`.

| Offset | Meaning |
|---|---|
| `0x42780` | Story-flag bitfield. Flag *n* is byte `0x42780 + n/8`, bit `n % 8` |
| `0x349d0` | The game's small table of saved integer variables: variable *i* is the little-endian int32 at `0x349d0 + 4*i` |

## Saved integer variables
Besides the flags the game keeps a few dozen named integers (minigame high scores, a few counters). Their index comes from the game's own variable table; the location was found from the code that reads them. Variables that belong to the chapter being played live in a working area while you play it. None of them records a dialogue answer: the Chapter 2 flower purchase, the Chapter 3 drink and the individual Wall Market answers are not in the save.

| Index | Meaning |
|---|---|
| `0x4d` | Chapter 3 odd jobs Tifa saw cleared (0–6; same as counting bits 7019–7024) |
| `0x4e` | Chapter 8 odd jobs Aerith saw cleared (0–6; same as counting bits 7203, 7208, 7213, 7218, 7223, 7228) |

The page doesn't need to read these: the two counts agree with the flags in every save checked.

## Progress flags
| Bits | Meaning |
|---|---|
| 800–817 | "Chapter *n* started": only the chapter being played is set |
| 850–867 | "Chapter *n* visited": every chapter up to the current one on this timeline. Chapter Select rewinds these to the replayed chapter |
| 1010 | The game has been finished (permanent) |

## Chapter-scoped flags
Most choice flags belong to one chapter. While you play that chapter they live in a separate working area. They are written into the bitfield when the chapter is cleared. Chapter Select does not erase other chapters' flags, so a save always holds the latest finished run of every chapter.

This was checked against 34 saves from two playthroughs: a chapter's flag count stays at zero until the save after its clear, and a Chapter 3 replay save still holds all later chapters' flags.

## Cross-checks
- Chapter 8: in every save, the number of odd jobs marked done matches Aerith's dress rank (all six gives rank A; five done and one missed gives rank B; two done gives rank C).
- Chapter 9: the route flags agree with Cloud's dress flags (Sam: dress 2, Madam M: dress 3).
- Chapter 3: the "sporty" answer was watched being set in the running game.

## Bits the catalogue reads
Every bit below is in the story-flag bitfield. The catalogue (`src/data/catalogue.ts`) holds only these numbers and our own wording; the game's internal names stay in private research notes.

### Choices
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

## The Chapter 14 visitor
The rule is read from the game's own rule tables, not from guides. The game counts cleared odd jobs and checks five rules in order; the first that matches decides:

1. Tifa's count (bits 7019–7024 set) and Aerith's count (7203, 7208, 7213, 7218, 7223, 7228 set) are both under 3 → Barret.
2. The counts are equal and Cloud checked on Aerith first in Chapter 10 (5925) → Aerith.
3. The counts are equal and Cloud checked on Tifa first (5926) → Tifa.
4. Aerith's count is higher → Aerith.
5. Anything else → Tifa.

There are no hidden points: the flowers, the drink and the Wall Market answers don't count.

| Bits | Meaning |
|---|---|
| 6241 / 6242 / 6243 | The game's own route record: Aerith / Barret / Tifa. It is the rule's result, refreshed as the counts change (a save mid-Chapter 10 already showed Barret right after a Chapter 3 replay). The page shows it as a check on the rule |
| 6244 / 6245 / 6246 | Tifa / Barret / Aerith visit seen, in any playthrough. Never cleared |

### Chapter Select replays
After the ending (bit 1010), Chapter Select can replay any chapter. Replaying Chapter 3 or 8 replaces that chapter's odd-job bits with the replay's, and replaying Chapter 10 records who was checked on first again. Chapter 14 then uses whatever the save holds when it starts. Seen across the author's saves: Chapter 8 odd jobs went 6 → 5 → 2 over three replays. This is what the replay planner (`src/chapter14-planner.ts`) works from.
