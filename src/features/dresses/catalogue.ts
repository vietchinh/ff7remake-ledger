// The dress catalogue and the story flags that record each dress. Found by
// reading the game's Play Log code (UEndMainPlaylogList) and its PlayerTable /
// StoryFlag data tables; see docs/save-format.md.
//
// This feature is the "Outfits" tab (#/outfits): the page calls it that so the
// tab name gives nothing away, while the code and the report text say "dress".

import type { ChapterNumber } from "../../core/save-format.ts";

/** One value per dress slot, in slot order. */
export type PerSlot<T> = readonly [T, T, T];

/** Index of a character's dress (0-2); also the order of its choice flags. */
export type DressSlot = 0 | 1 | 2;

export interface Dress {
  readonly label: string;
  readonly look: string;
  readonly hint: string;
}

/**
 * Every dress is first seen at the very end of Chapter 9, whatever decides it
 * earlier (Tifa's in Chapter 3, Aerith's in Chapter 8): nothing about them
 * shows before the spoiler gate shows that chapter.
 */
export const DRESS_CHAPTER: ChapterNumber = 9;

export interface Character {
  readonly name: string;
  /** Interleaving column of this character's dress flags (Cloud 0, Tifa 1, Aerith 2). */
  readonly column: number;
  /** What decides the dress this playthrough gives ("Chapter 3 bedroom answer"). */
  readonly decidedBy: string;
  /** Present when a story choice already decides the dress this playthrough gives. */
  readonly choiceFlags?: PerSlot<number>;
  /** How "This run" names the choice behind each choiceFlags slot ("rank C"), when the dress name alone doesn't say. */
  readonly choiceLabels?: PerSlot<string>;
  readonly dresses: PerSlot<Dress>;
}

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
