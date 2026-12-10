// The choice catalogue: which story-flag bits answer which question.
// Entries carry only bit numbers and our own descriptions; the game's internal
// flag names behind them stay in the private research notes.
//
// Every entry has been checked two ways: the flag's internal name/structure
// in the game's StoryFlag table, and at least two guides (see README.md).
// The Chapter 14 visitor rule at the end is read directly from the game's data.
// Entries we could not pin down are left out rather than guessed.
//
// Entry kinds:
//   choice — a question with fixed answers, seen once its scene was played:
//            one of `reachedWhen` is set (default: any answer flag) and every
//            flag in `requires` is set (the scene's own preconditions). All
//            answers are listed and the ones whose flag is set are marked. An
//            answer's `fallbackFlags` count only when no answer's own `flags`
//            are set (with `fallbackNote`). Under "seen", only an on-screen
//            menu (`onScreenOptions`) lists the answers not taken, because the
//            player read them; any other outcome shows only the one played.
//   task   — an odd job or challenge, seen once finished (doneWhen).
//            Status: done (doneWhen), missed (missedWhen), open (offered,
//            not finished) or not reached (never offered).
//
// Which entries show is the spoiler gate's call (core/spoiler-gate.ts): by
// default only seen entries of chapters up to the current one.
//
// Wording rule: notes and labels never mention anything the player can't
// have seen yet when the entry appears (no counts of jobs, no later events).
//
// Chapter-scoped flags are written into the save when a chapter is cleared,
// so they describe the latest finished run of that chapter.

import type { ChapterNumber } from "../../core/save-format.ts";

/** A story-flag bit number: flag n is byte n/8, bit n%8 of the story bitfield. */
export type Flag = number;

export type CategoryId = "story" | "sideQuests" | "minigames" | "relationships";

export interface Category {
  readonly id: CategoryId;
  readonly label: string;
}

export interface Answer {
  readonly label: string;
  readonly flags: readonly Flag[];
  /** Counted only when no answer's own `flags` are set. */
  readonly fallbackFlags?: readonly Flag[];
  /** About a Hard run (only a cleared game has one), so under "seen" and "missed" it shows only on a cleared save. */
  readonly fallbackNote?: string;
}

interface EntryBase {
  readonly id: string;
  readonly category: CategoryId;
  readonly title: string;
}

/** Where an entry's consequence plays: its chapter, and the flags that mark it played, if known. */
export interface Consequence {
  readonly chapter: ChapterNumber;
  readonly flags?: readonly Flag[];
}

/** Wording for an entry not played yet while its own chapter is being played (it names nothing the chapter hasn't shown yet). */
export interface InChapterWording {
  readonly note: string;
  readonly answers: readonly string[];
}

export interface ChoiceEntry extends EntryBase {
  readonly kind: "choice";
  /** A few words for the mosaic's tiles ("Bomb timer"); the title says it in full. */
  readonly shortTitle: string;
  readonly note?: string;
  /** The answers were on screen as a menu, so the player saw all of them. Default false: an outcome decided off screen. */
  readonly onScreenOptions?: boolean;
  /** What it decides later: its text (the explainer) shows only once that is reached. */
  readonly consequence?: Consequence;
  /** Under "missed", while the entry's chapter is the current one and the entry isn't played. */
  readonly inChapter?: InChapterWording;
  readonly answers: readonly Answer[];
  /** Default: any answer flag (including fallbacks). */
  readonly reachedWhen?: readonly Flag[];
  /** The scene's own preconditions: every flag must be set. */
  readonly requires?: readonly Flag[];
  /** Several answers can be marked at once. */
  readonly multiple?: boolean;
  /** The one explainer the catalogue names. */
  readonly explain?: "chapter14Visitor";
}

export interface TaskEntry extends EntryBase {
  readonly kind: "task";
  readonly note: string | undefined;
  readonly offeredWhen: readonly Flag[];
  readonly doneWhen: readonly Flag[];
  readonly missedWhen: readonly Flag[];
}

export type Entry = ChoiceEntry | TaskEntry;
export type EntryKind = Entry["kind"];

export interface Chapter {
  readonly number: ChapterNumber;
  readonly title: string;
  readonly entries: readonly Entry[];
}

export type Visitor = "Tifa" | "Aerith" | "Barret";

/** What a Chapter 14 visitor rule looks at. */
export interface RuleCounts {
  readonly tifa: number;
  readonly aerith: number;
  readonly aerithFirst: boolean;
  readonly tifaFirst: boolean;
}

export interface VisitorRule {
  readonly visitor: Visitor;
  readonly text: string;
  readonly test: (counts: RuleCounts) => boolean;
}

export interface RouteRecord {
  readonly visitor: Visitor;
  readonly flag: Flag;
}

export interface VisitorRuleSet {
  readonly tifaJobs: readonly Flag[];
  readonly aerithJobs: readonly Flag[];
  readonly checkedFirst: { readonly aerith: Flag; readonly tifa: Flag };
  readonly routeRecord: readonly RouteRecord[];
  /** Checked in order; the last one matches every state. */
  readonly rules: readonly VisitorRule[];
}

export const CATEGORIES: readonly Category[] = Object.freeze([
  { id: "story", label: "Story choices" },
  { id: "sideQuests", label: "Odd jobs" },
  { id: "minigames", label: "Minigames and challenges" },
  { id: "relationships", label: "Relationships" },
]);

interface TaskFlags {
  readonly offeredWhen: readonly Flag[];
  readonly doneWhen: readonly Flag[];
  readonly missedWhen?: readonly Flag[];
  readonly category?: CategoryId;
}

// Tasks carry no note today; the key stays so every entry has the same shape.
const task = (id: string, title: string, { offeredWhen, doneWhen, missedWhen = [], category = "sideQuests" }: TaskFlags): TaskEntry =>
  Object.freeze({ kind: "task", id, category, title, note: undefined, offeredWhen, doneWhen, missedWhen });

// Each pull-up level is a Chapter 14 entry. Under "missed" all three show from
// Chapter 14, marked until won.
const pullUpLevel = (level: string, flag: Flag): TaskEntry =>
  task(`ch14-pullups-${level.toLowerCase()}`, `Pull-up contest won on ${level}`, { offeredWhen: [flag], doneWhen: [flag], category: "minigames" });

export const CHAPTERS: readonly Chapter[] = Object.freeze([
  {
    number: 1,
    title: "The Destruction of Mako Reactor 1",
    entries: [
      {
        kind: "choice",
        id: "ch1-bomb-timer",
        category: "story",
        title: "How long Cloud set the bomb's timer for",
        shortTitle: "Bomb timer",
        onScreenOptions: true,
        answers: [
          // A Hard run of Chapter 1 only offers 20 minutes; it records a
          // lasting result flag (5098) instead of 1024. Counted only when
          // neither normal flag is set.
          { label: "20 minutes", flags: [1024], fallbackFlags: [5098], fallbackNote: "Recorded from a Hard run, where 20 minutes is the only option." },
          { label: "30 minutes", flags: [1025] },
        ],
      },
    ],
  },
  {
    number: 3,
    title: "Home Sweet Slum",
    entries: [
      {
        kind: "choice",
        id: "ch3-tifa-outfit",
        category: "story",
        title: "Tifa: “I wonder what would suit me.” (“Alone at Last”)",
        shortTitle: "Tifa's question",
        onScreenOptions: true,
        consequence: { chapter: 9 },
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
      task("ch3-rat-problem", "Rat Problem", { offeredWhen: [7000, 7006], doneWhen: [7019], missedWhen: [7025] }),
      task("ch3-nuisance-in-the-factory", "Nuisance in the Factory", { offeredWhen: [7001, 7008], doneWhen: [7020], missedWhen: [7026] }),
      task("ch3-chadleys-report", "Chadley's Report", { offeredWhen: [7005, 7012], doneWhen: [7024], missedWhen: [7030] }),
      task("ch3-on-the-prowl", "On the Prowl", { offeredWhen: [7002, 7009], doneWhen: [7021], missedWhen: [7027] }),
      task("ch3-graveyard", "Just Flew in from the Graveyard", { offeredWhen: [7003, 7010], doneWhen: [7022], missedWhen: [7028] }),
      task("ch3-lost-friends", "Lost Friends", { offeredWhen: [7004, 7011], doneWhen: [7023], missedWhen: [7029] }),
    ],
  },
  {
    number: 7,
    title: "A Trap Is Sprung",
    entries: [
      {
        kind: "choice",
        id: "ch7-keycard-consoles",
        category: "story",
        // Names no boss: before the fight the game hasn't named it.
        title: "Which parts Cloud's keycards removed most",
        shortTitle: "Keycard consoles",
        note: "Counted over every console you used a keycard on.",
        // Exactly one of the four is set when Chapter 7 is cleared. The last
        // one is the game's own "two kinds came out even" result.
        answers: [
          { label: "AI programming cores", flags: [5650] },
          { label: "Big Bomber shells", flags: [5651] },
          { label: "M-units", flags: [5652] },
          { label: "A tie between two kinds", flags: [5653] },
        ],
      },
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
        id: "ch8-leaf-house-mural",
        category: "story",
        title: "Which flowers the Leaf House mural was made from",
        shortTitle: "Leaf House mural",
        note: "Set by the flowers you and Aerith picked for it.",
        answers: [
          { label: "Yellow", flags: [6887] },
          { label: "White", flags: [6888] },
          { label: "Green", flags: [6889] },
        ],
      },
      {
        kind: "choice",
        id: "ch8-aerith-rank",
        category: "relationships",
        title: "How much Aerith saw Cloud help out",
        shortTitle: "Aerith's view",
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
        shortTitle: "Wall Market favours",
        note: "Decided by your answers to Sam, the massage parlour and others.",
        // Madam M and the massage parlour come mid-chapter.
        // Q-18: provisional until a "met Madam M" flag is found, see the in-game check in the audit notes.
        inChapter: { note: "Decided by your answers and favours during this chapter.", answers: ["Sam's", "Someone else's"] },
        answers: [
          { label: "Sam's", flags: [6878] },
          { label: "Madam M's", flags: [6877] },
        ],
      },
    ],
  },
  {
    number: 10,
    title: "Rough Waters",
    entries: [
      {
        kind: "choice",
        id: "ch10-checked-first",
        category: "relationships",
        title: "Who Cloud checked on first in the sewers",
        shortTitle: "Checked on first",
        answers: [
          { label: "Tifa", flags: [5926] },
          { label: "Aerith", flags: [5925] },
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
        shortTitle: "Sleepless night",
        note: "Marks every version you've seen, in any playthrough.",
        multiple: true,
        explain: "chapter14Visitor",
        // The rule and the save's prediction wait for the scene itself.
        consequence: { chapter: 14, flags: [6244, 6245, 6246] },
        answers: [
          { label: "Tifa", flags: [6244] },
          { label: "Aerith", flags: [6246] },
          { label: "Barret", flags: [6245] },
        ],
      },
    ],
  },
]);

// Who visits Cloud on the Chapter 14 night, read from the game's own rule
// tables (actions actCmn_setChanp014_Branch_*, conditions sctCmn_SubTifa_1-6,
// sctCmn_SubAir_1-6, sctCmn_IsFailSubQue_Both, sctCmn_IsSameCount_*). There
// are no hidden points: the game counts cleared odd jobs and checks these
// rules in order; the first that matches decides. Checked against every one
// of the author's saves (outcome flags 6241-6243).
export const CHAPTER_14_VISITOR: VisitorRuleSet = Object.freeze<VisitorRuleSet>({
  tifaJobs: [7019, 7020, 7021, 7022, 7023, 7024], // Chapter 3 odd jobs cleared
  aerithJobs: [7203, 7208, 7213, 7218, 7223, 7228], // Chapter 8 odd jobs cleared
  checkedFirst: { aerith: 5925, tifa: 5926 }, // Chapter 10 sewers: who Cloud checked on first (same flags as ch10-checked-first)
  // The game's own route record: the rule's result, which the game refreshes
  // as the counts change (a save mid-Chapter 10 already showed the new route
  // after a Chapter 3 replay). 6244-6246 instead mark every visitor ever seen.
  routeRecord: [{ visitor: "Aerith", flag: 6241 }, { visitor: "Barret", flag: 6242 }, { visitor: "Tifa", flag: 6243 }],
  rules: [
    { visitor: "Barret", text: "Tifa's and Aerith's counts are both under 3", test: (c) => c.tifa < 3 && c.aerith < 3 },
    { visitor: "Aerith", text: "Both counts are equal, and Cloud checked on Aerith first in the Chapter 10 sewers", test: (c) => c.tifa === c.aerith && c.aerithFirst },
    { visitor: "Tifa", text: "Both counts are equal, and Cloud checked on Tifa first in the Chapter 10 sewers", test: (c) => c.tifa === c.aerith && c.tifaFirst },
    { visitor: "Aerith", text: "Aerith's count is higher", test: (c) => c.tifa < c.aerith },
    { visitor: "Tifa", text: "Anything else", test: () => true },
  ],
});
