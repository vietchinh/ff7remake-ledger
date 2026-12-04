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

// Requirements per IGN's dress guide (cross-checked against the game data:
// Tifa's answer -> Costume flag was observed live; dress order matches the
// game's mannequin names Cloud Black/Blue/Purple, Tifa Purple/China/Wutai).
export const CHARACTERS = Object.freeze([
  {
    id: "cloud",
    name: "Cloud",
    column: 0,
    decidedBy: "Chapter 9 side quests",
    dresses: [
      { label: "Dress 1", look: "Basic black", hint: "Complete only one Chapter 9 side quest (Burning Thighs is the shortest)" },
      { label: "Dress 2", look: "Blue corset", hint: "Get Chocobo Sam's quests (play his coin toss, pick the Poor Man's Massage) and complete all of them" },
      { label: "Dress 3", look: "Purple with tiara", hint: "Get Madam M's quests (skip Sam's coin toss, pick the Expensive Massage) and complete all of them" },
    ],
  },
  {
    id: "tifa",
    name: "Tifa",
    column: 1,
    decidedBy: "Chapter 3 bedroom answer",
    choiceFlags: TIFA_COSTUME_FLAGS,
    dresses: [
      { label: "Dress 1", look: "Violet cocktail", hint: "Do all 6 Chapter 3 side quests, then answer “Mature” in “Alone at Last”" },
      { label: "Dress 2", look: "Leopard cheongsam", hint: "Do all 6 Chapter 3 side quests, then answer “Sporty” in “Alone at Last”" },
      { label: "Dress 3", look: "Black kimono", hint: "Do all 6 Chapter 3 side quests, then answer “Exotic” in “Alone at Last”" },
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
      { label: "Dress 1", look: "Light pink", hint: "Complete 0–2 Chapter 8 side quests" },
      { label: "Dress 2", look: "Pink halter", hint: "Complete 3–4 Chapter 8 side quests" },
      { label: "Dress 3", look: "Red gown", hint: "Complete 5 or more Chapter 8 side quests" },
    ],
  },
]);

export const DRESS_SLOTS = Object.freeze([0, 1, 2]);
