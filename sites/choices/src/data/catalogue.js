// The choice catalogue: which story-flag bits answer which question.
// Only bit numbers and our own descriptions are published here; the game's
// internal flag names stay in the private research notes.
//
// Every entry has been checked two ways: the flag's internal name/structure
// in the game's StoryFlag table, and at least two guides (see README.md).
// Entries we could not pin down are left out rather than guessed.
//
// Entry kinds:
//   choice — a question with fixed answers. Shown only when one of
//            `reachedWhen` is set (default: any answer flag) and every flag in
//            `requires` is set (the scene's own preconditions), so a scene you
//            haven't played never appears. All answers are listed and the
//            ones whose flag is set are marked.
//   task   — an odd job or challenge. Shown only once offered.
//            Status: done (doneWhen), missed (missedWhen) or open.
//
// Wording rule: notes and labels never mention anything the player can't
// have seen yet when the entry appears (no counts of jobs, no later events).
//
// Chapter-scoped flags are written into the save when a chapter is cleared,
// so they describe the latest finished run of that chapter.

export const CATEGORIES = Object.freeze([
  { id: "story", label: "Story choices" },
  { id: "sideQuests", label: "Odd jobs" },
  { id: "minigames", label: "Minigames and challenges" },
  { id: "relationships", label: "Relationships" },
]);

const task = (id, title, { offeredWhen, doneWhen, missedWhen = [], category = "sideQuests" }, note) =>
  Object.freeze({ kind: "task", id, category, title, note, offeredWhen, doneWhen, missedWhen });

// Each pull-up level counts as its own entry, shown only once won, so a level
// the player never unlocked is never named.
const pullUpLevel = (level, flag) =>
  task(`ch14-pullups-${level.toLowerCase()}`, `Pull-up contest won on ${level}`, { offeredWhen: [flag], doneWhen: [flag], category: "minigames" });

export const CHAPTERS = Object.freeze([
  {
    number: 3,
    title: "Home Sweet Slum",
    entries: [
      {
        kind: "choice",
        id: "ch3-tifa-outfit",
        category: "story",
        title: "Tifa asks what she'd look good in (“Alone at Last”)",
        // The scene only plays once every Chapter 3 odd job is cleared
        // (bits 7019-7024, one "cleared" flag per job). Without it the game
        // may still set the first answer as a default, which must not show.
        requires: [7019, 7020, 7021, 7022, 7023, 7024],
        answers: [
          { label: "Something refined", flags: [7062] },
          { label: "Something… sporty?", flags: [7063] },
          { label: "Something exotic?", flags: [7064] },
        ],
      },
      task("ch3-chadleys-report", "Chadley's Report", { offeredWhen: [7005, 7012], doneWhen: [7024], missedWhen: [7030] }),
      task("ch3-on-the-prowl", "On the Prowl", { offeredWhen: [7002, 7009], doneWhen: [7021], missedWhen: [7027] }),
      task("ch3-graveyard", "Just Flew in from the Graveyard", { offeredWhen: [7003, 7010], doneWhen: [7022], missedWhen: [7028] }),
      task("ch3-lost-friends", "Lost Friends", { offeredWhen: [7004, 7011], doneWhen: [7023], missedWhen: [7029] }),
    ],
  },
  {
    number: 8,
    title: "Budding Bodyguard",
    entries: [
      task("ch8-weapons-on-a-rampage", "Weapons on a Rampage", { offeredWhen: [7200], doneWhen: [7203], missedWhen: [7204] }),
      task("ch8-kids-on-patrol", "Kids on Patrol", { offeredWhen: [7205], doneWhen: [7208], missedWhen: [7209] }),
      task("ch8-moogle-merchant", "The Mysterious Moogle Merchant", { offeredWhen: [7210], doneWhen: [7213], missedWhen: [7214] }),
      task("ch8-verified-hero", "A Verified Hero", { offeredWhen: [7215], doneWhen: [7218], missedWhen: [7219] }),
      task("ch8-angel-of-the-slums", "The Angel of the Slums", { offeredWhen: [7220], doneWhen: [7223], missedWhen: [7224] }),
      task("ch8-paying-respects", "Paying Respects", { offeredWhen: [7225], doneWhen: [7228], missedWhen: [7229] }),
      {
        kind: "choice",
        id: "ch8-aerith-rank",
        category: "relationships",
        title: "How much Aerith saw Cloud help out",
        answers: [
          { label: "Rank C", flags: [5824] },
          { label: "Rank B", flags: [5825] },
          { label: "Rank A", flags: [5826] },
        ],
      },
    ],
  },
  {
    number: 9,
    title: "The Town That Never Sleeps",
    entries: [
      {
        kind: "choice",
        id: "ch9-route",
        category: "story",
        title: "Whose favours Cloud ran around Wall Market for",
        note: "Decided by your answers to Sam, the massage parlour and others.",
        answers: [
          { label: "Sam's", flags: [6878] },
          { label: "Madam M's", flags: [6877] },
        ],
      },
    ],
  },
  {
    number: 14,
    title: "In Search of Hope",
    entries: [
      task("ch14-chocobo-search", "Chocobo Search", { offeredWhen: [7457, 7402], doneWhen: [7407] }),
      task("ch14-wavering-heart", "Wavering Heart", { offeredWhen: [7459, 7417], doneWhen: [7418] }),
      task("ch14-power-of-music", "The Power of Music", { offeredWhen: [7460, 7419], doneWhen: [7424] }),
      task("ch14-secret-medicine", "Secret Medicine", { offeredWhen: [7461, 7425], doneWhen: [7430] }),
      pullUpLevel("Easy", 7557),
      pullUpLevel("Normal", 7558),
      pullUpLevel("Hard", 7559),
      {
        kind: "choice",
        id: "ch14-night-visit",
        category: "relationships",
        title: "Who joined Cloud on the sleepless night",
        note: "Marks every version you've seen, in any playthrough.",
        multiple: true,
        // Only what at least two guides agree on (RPG Site, Inverse, GameRant;
        // GameSpot's guide is the user's pick but refuses automated reads).
        guide: {
          title: "How to see each version",
          steps: [
            "Who comes depends on how much Cloud did with Tifa and with Aerith earlier on.",
            "Tifa: finish Tifa's odd jobs in Chapter 3, and check on Tifa first in the Chapter 10 sewers.",
            "Aerith: finish Aerith's odd jobs in Chapter 8, and check on Aerith first in the Chapter 10 sewers.",
            "Barret: do only one or two of those odd jobs in each chapter.",
            "If you finish them all, the Chapter 10 pick decides between Tifa and Aerith.",
          ],
          sources: [
            { label: "GameSpot", url: "https://www.gamespot.com/articles/ff7-remake-chapter-14-resolution-guide-how-to-unlo/1100-6476150/" },
            { label: "RPG Site", url: "https://www.rpgsite.net/feature/9642-final-fantasy-vii-remake-choices-guide-consequences-for-every-branching-choice-decision" },
            { label: "Inverse", url: "https://www.inverse.com/gaming/final-fantasy-7-remake-chapter-14-resolutions-cutscenes-date-affection" },
            { label: "GameRant", url: "https://gamerant.com/final-fantasy-7-remake-chapter-14-resolution-scene/" },
          ],
        },
        answers: [
          { label: "Tifa", flags: [6244] },
          { label: "Aerith", flags: [6246] },
          { label: "Barret", flags: [6245] },
        ],
      },
    ],
  },
]);
