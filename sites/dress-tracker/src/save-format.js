// Layout of an FF7 Remake Intergrade (PC) slot save and the dress catalogue.
// Found by reading the game's Play Log code (UEndMainPlaylogList) and its
// PlayerTable / StoryFlag data tables; see README.md for details.

export const SAVE_LAYOUT = Object.freeze({
  size: 9_434_752,
  magic: "RESD",
  magicOffset: 0x10,
  chapterOffset: 0x28, // 0-based chapter number
  storyFlagsOffset: 0x42780, // story flag n = byte offset + n/8, bit n%8
});

// stfSeeChangeCloth_00.._08: one permanent flag per dress, interleaved by
// character column (Cloud 0, Tifa 1, Aerith 2) across three dress slots.
export const SEEN_DRESS_FIRST_FLAG = 150;

// Choices that decide which dress the current playthrough will give.
// Index in each array = dress slot it leads to.
export const TIFA_COSTUME_FLAGS = Object.freeze([7062, 7063, 7064]); // stf030_SLUM7_Tifa_Costume1..3
export const AERITH_RANK_FLAGS = Object.freeze([5824, 5825, 5826]); // stf080_AerithDressRank C, B, A

export const CHARACTERS = Object.freeze([
  {
    id: "cloud",
    name: "Cloud",
    column: 0,
    decidedBy: "Decided during Chapter 9 itself",
    dresses: [
      { label: "Dress 1", look: "Simplest", hint: "Lowest Wall Market rank: skip the optional Chapter 9 side quests" },
      { label: "Dress 2", look: "Mid-rank", hint: "Middle Wall Market rank in Chapter 9" },
      { label: "Dress 3", look: "Most glamorous", hint: "Highest Wall Market rank in Chapter 9" },
    ],
  },
  {
    id: "tifa",
    name: "Tifa",
    column: 1,
    decidedBy: "Chapter 3 bedroom answer",
    choiceFlags: TIFA_COSTUME_FLAGS,
    dresses: [
      { label: "Dress 1", look: "Purple", hint: "Chapter 3 bedroom answer: “Mature”" },
      { label: "Dress 2", look: "Qipao", hint: "Chapter 3 bedroom answer: “Sporty”" },
      { label: "Dress 3", look: "Wutai-style", hint: "Chapter 3 bedroom answer: “Exotic”" },
    ],
  },
  {
    id: "aerith",
    name: "Aerith",
    column: 2,
    decidedBy: "Chapter 8 rank",
    choiceFlags: AERITH_RANK_FLAGS,
    choiceLabels: ["rank C", "rank B", "rank A"],
    dresses: [
      { label: "Dress 1", look: "Simplest", hint: "Rank C: do as few Chapter 8 side quests as possible" },
      { label: "Dress 2", look: "Mid-rank", hint: "Rank B: do some of the Chapter 8 side quests" },
      { label: "Dress 3", look: "Most glamorous", hint: "Rank A: do all Chapter 8 side quests" },
    ],
  },
]);

export const DRESS_SLOTS = Object.freeze([0, 1, 2]);
