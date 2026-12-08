# Save format (what `choice-report.js` reads)

> **Spoiler warning:** this document covers events from the whole game.

`ff7remakeNNN.sav` is an unencrypted 9 434 752-byte image with `RESD` at `0x10`.

| Offset | Meaning |
|---|---|
| `0x42780` | Story-flag bitfield. Flag *n* is byte `0x42780 + n/8`, bit `n % 8` |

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
