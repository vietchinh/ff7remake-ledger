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
//            `reachedWhen` is set (default: any answer flag), so a scene you
//            haven't played never appears. All answers are listed and the
//            ones whose flag is set are marked.
//   task   — an odd job or challenge. Shown only once offered.
//            Status: done (doneWhen), missed (missedWhen) or open.
//
// Chapter-scoped flags are written into the save when a chapter is cleared,
// so they describe the latest finished run of that chapter.

export const CATEGORIES = Object.freeze([
  { id: "story", label: "Story choices" },
  { id: "sideQuests", label: "Odd jobs" },
  { id: "minigames", label: "Minigames and challenges" },
  { id: "relationships", label: "Relationships" },
  { id: "dresses", label: "Dresses" },
]);

const task = (id, title, { offeredWhen, doneWhen, missedWhen = [] }, note) =>
  Object.freeze({ kind: "task", id, category: "sideQuests", title, note, offeredWhen, doneWhen, missedWhen });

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
        note: "With all six odd jobs done, this picks Tifa's Wall Market dress.",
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
        category: "dresses",
        title: "How much Aerith saw Cloud help out (her dress rank)",
        note: "Counts this chapter's six odd jobs and picks Aerith's Wall Market dress.",
        answers: [
          { label: "0–2 odd jobs", flags: [5824] },
          { label: "3–5 odd jobs", flags: [5825] },
          { label: "All 6", flags: [5826] },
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
        note: "Decided by your answers to Sam, the massage parlour and others; it picks Cloud's dress.",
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
      {
        kind: "choice",
        id: "ch14-pullups",
        category: "minigames",
        title: "Pull-up contest levels won",
        multiple: true,
        answers: [
          { label: "Easy", flags: [7557] },
          { label: "Normal", flags: [7558] },
          { label: "Hard", flags: [7559] },
        ],
      },
      {
        kind: "choice",
        id: "ch14-night-visit",
        category: "relationships",
        title: "Who joined Cloud on the sleepless night",
        note: "Depends on hidden affection. Marks every version you've seen, in any playthrough.",
        multiple: true,
        answers: [
          { label: "Tifa", flags: [6244] },
          { label: "Aerith", flags: [6246] },
          { label: "Barret", flags: [6245] },
        ],
      },
    ],
  },
]);
