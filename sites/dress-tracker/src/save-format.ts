// Layout of an FF7 Remake Intergrade (PC) slot save and the dress catalogue.
// Found by reading the game's Play Log code (UEndMainPlaylogList) and its
// PlayerTable / StoryFlag data tables; see README.md for details.

/** One value per dress slot, in slot order. */
export type PerSlot<T> = readonly [T, T, T];

/** Index of a character's dress (0-2); also the order of its choice flags. */
export type DressSlot = 0 | 1 | 2;

export interface Dress {
  readonly label: string;
  readonly look: string;
  readonly hint: string;
}

export interface Character {
  readonly id: string;
  readonly name: string;
  /** Interleaving column of this character's dress flags (Cloud 0, Tifa 1, Aerith 2). */
  readonly column: number;
  readonly decidedBy: string;
  /** Present when a story choice already decides the dress this playthrough gives. */
  readonly choiceFlags?: PerSlot<number>;
  readonly choiceLabels?: PerSlot<string>;
  readonly dresses: PerSlot<Dress>;
}

export const SAVE_LAYOUT = Object.freeze({
  size: 9_434_752,
  magic: "RESD",
  magicOffset: 0x10,
  // Byte 0x28 follows where the save was made rather than the chapter: it
  // matches chapter - 1 in most places, but 31 saves showed Chapters 8, 9
  // and a replayed 14 all at 8, Chapters 16-18 all at 16, and Chapter Select
  // never changing it on its own. So the chapter being played is read from the
  // "chapter started" story flags below; this byte is only the fallback.
  areaOffset: 0x28,
  // Story flags 800-817: one per chapter (chapter n = 800 + n - 1), set only
  // for the chapter currently being played, replays included.
  chapterStartedFirstFlag: 800,
  chapterCount: 18,
  storyFlagsOffset: 0x42780, // story flag n = byte offset + n/8, bit n%8
});

// stfSeeChangeCloth_00.._08: one permanent flag per dress, interleaved by
// character column (Cloud 0, Tifa 1, Aerith 2) across three dress slots.
export const SEEN_DRESS_FIRST_FLAG = 150;

// Choices that decide which dress the current playthrough will give.
// Index in each array = dress slot it leads to.
export const TIFA_COSTUME_FLAGS: PerSlot<number> = Object.freeze([7062, 7063, 7064] as const); // stf030_SLUM7_Tifa_Costume1..3
export const AERITH_RANK_FLAGS: PerSlot<number> = Object.freeze([5824, 5825, 5826] as const); // stf080_AerithDressRank C, B, A

// Requirements: where IGN, the Final Fantasy Wiki, Game8, Fextralife and PowerPyx agree.
// Slot order matches Square Enix's own post-play survey numbering (cross-checked against the game data:
// Tifa's answer -> Costume flag was observed live; dress order matches the
// game's mannequin names Cloud Black/Blue/Purple, Tifa Purple/China/Wutai).
export const CHARACTERS: readonly Character[] = Object.freeze([
  {
    id: "cloud",
    name: "Cloud",
    column: 0,
    decidedBy: "Chapter 9 side quests",
    dresses: [
      { label: "Dress 1", look: "Basic black", hint: "Do no Chapter 9 side quests (finishing either quest set changes the dress)" },
      { label: "Dress 2", look: "Blue corset", hint: "Chocobo Sam's set: Burning Thighs, The Party Never Stops, A Dynamite Body (play his coin toss, pick the Poor Man's Massage)" },
      { label: "Dress 3", look: "Purple with tiara", hint: "Madam M's set: Burning Thighs, The Price of Thievery, Shears' Counterattack (skip Sam's coin toss, pick the Expensive Massage)" },
    ],
  },
  {
    id: "tifa",
    name: "Tifa",
    column: 1,
    decidedBy: "Chapter 3 bedroom answer",
    choiceFlags: TIFA_COSTUME_FLAGS,
    dresses: [
      { label: "Dress 1", look: "Violet (refined)", hint: "Default: skip “Alone at Last”, or answer “Something refined” (“Mature” before Intergrade)" },
      { label: "Dress 2", look: "Leopard cheongsam", hint: "Do all 6 Chapter 3 side quests, then answer “Something… sporty?” in “Alone at Last”" },
      { label: "Dress 3", look: "Black kimono", hint: "Do all 6 Chapter 3 side quests, then answer “Something exotic?” in “Alone at Last”" },
    ],
  },
  {
    id: "aerith",
    name: "Aerith",
    column: 2,
    decidedBy: "Chapter 8 side quests",
    choiceFlags: AERITH_RANK_FLAGS,
    choiceLabels: ["rank C", "rank B", "rank A"],
    dresses: [
      { label: "Dress 1", look: "Light pink", hint: "Do 0–2 of the 6 Chapter 8 side quests (rank C)" },
      { label: "Dress 2", look: "Pink halter", hint: "Do 3–5 of the 6 Chapter 8 side quests (rank B)" },
      { label: "Dress 3", look: "Red gown", hint: "Do all 6 Chapter 8 side quests (rank A)" },
    ],
  },
]);

export const DRESS_SLOTS: PerSlot<DressSlot> = Object.freeze([0, 1, 2] as const);
