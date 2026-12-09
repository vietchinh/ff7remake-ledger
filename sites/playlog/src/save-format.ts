// Layout of an FF7 Remake Intergrade (PC) slot save, for the Play Log rows we
// have decoded. Found by reading the game's Play Log code (UEndMainPlaylogList)
// and data tables in memory; each row was checked against the values the
// in-game Play Log screen rendered (2026-12-06 and 2026-12-08).

export const SAVE_LAYOUT = Object.freeze({
  size: 9_434_752,
  magic: "RESD",
  magicOffset: 0x10,
  // The game's flag reader returns false for every flag unless this uint32 is 7
  // (it compares the save's version, GameInstance+0x890, against 7).
  versionOffset: 0x20,
  version: 7,
  // Byte 0x28 follows where the save was made rather than the chapter: it
  // matches chapter - 1 in most places, but 31 saves showed Chapters 8, 9
  // and a replayed 14 all at 8, Chapters 16-18 all at 16, and Chapter Select
  // never changing it on its own. So the chapter being played is read from the
  // "chapter started" story flags below; this byte is only the fallback.
  areaOffset: 0x28,
  // Story flags 800-817: one per chapter (chapter n = 800 + n - 1), set only
  // for the chapter currently being played, replays included.
  chapterStartedFirstFlag: 800,
  // Area bytes from here on would be past the main game: the Chapter table's
  // INTERmission rows have ids 22 / 23 (bytes 21 / 22), and ids 20 / 21 are
  // placeholders. Inferred from the table only; no INTERmission save has been
  // seen yet, and the byte follows the save area, so it's used together with
  // "no main-game chapter-started flag".
  firstIntermissionAreaByte: 20,
  learnedSkillsOffset: 0x425f0, // up to 100 x uint32 skill IDs, 0-terminated
  learnedSkillsCapacity: 100,
  enemyRecordsOffset: 0x42f94, // one 8-byte record per enemy book index
  enemyRecordSize: 8,
  storyFlagsOffset: 0x42780, // story flag n = byte offset + n/8, bit n%8
  inventoryOffset: 0x34dd0, // 0x800 entries of 0x18 bytes: uint32 item ID at +8, uint32 count at +0xc
  inventoryCapacity: 0x800,
  inventoryEntrySize: 0x18,
});

// An enemy record is a uint32 of flags followed by a uint32 "Number Defeated".
// Flag meanings were matched against the in-game Enemy Intel battle log of five
// enemies (Hellhound, Trypapolis, Phantom, Rude, Crab Warden) and agree with
// the masks the game's own code tests.
export const ENEMY_RECORD_BITS = Object.freeze({
  intelCollected: 0x01, // Play Log "Enemy Intel Collected"
  assessed: 0x02, // Play Log "Enemies Assessed" / battle log "Assessed"
  staggered: 0x20,
  weaknessExploited: 0xfffc0, // any of bits 6-19 (one per weakness type)
  struckByLimitBreak: 0x100000,
  partCrippled: 0x200000,
  skillLearned: 0x400000,
});

// Battle log entries in the order the game lists them; each id is a key of ENEMY_RECORD_BITS.
export type BattleLogEntryId = Exclude<keyof typeof ENEMY_RECORD_BITS, "intelCollected">;
export interface BattleLogEntry {
  readonly id: BattleLogEntryId;
  readonly label: string;
}
export const BATTLE_LOG_ENTRIES: readonly BattleLogEntry[] = Object.freeze([
  { id: "assessed", label: "Assessed" },
  { id: "staggered", label: "Staggered" },
  { id: "partCrippled", label: "Part Crippled" },
  { id: "weaknessExploited", label: "Weakness Exploited" },
  { id: "struckByLimitBreak", label: "Struck by Limit Break" },
  { id: "skillLearned", label: "Skill Learned" },
]);

// Play Log "Enemy Skills Learned": the four LearningSkill rows. Names and
// descriptions are the game's own text; "how to learn" comes from guides
// (RPGSite, PowerPyx, GameRant, Inverse, Game8, GameWith, Fextralife).
export interface EnemySkill {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly howToLearn: string;
}
export const ENEMY_SKILLS: readonly EnemySkill[] = Object.freeze([
  {
    id: 1_728_964,
    name: "Self-Destruct",
    description: "Deal a large amount of damage to enemies in the surrounding area while incapacitating self. Costs 2 ATB.",
    howToLearn: "Get hit by a Smogger's self-destruct (Chapter 14, or Chadley's combat simulator). Also Bomb in Corneo's Colosseum.",
  },
  {
    id: 554_509,
    name: "Spirit Siphon",
    description: "Drain HP from surrounding enemies. Costs 2 ATB.",
    howToLearn: "Get hit by a Phantom's Essence Drain (Chapter 14, “Missing Children”).",
  },
  {
    id: 785_011,
    name: "Algid Aura",
    description: "Imbue with a magical aura that deals ice damage on contact.",
    howToLearn: "Get hit by a Cerulean Drake's Icy Aura (Chapter 3 “Just Flew In from the Graveyard”, or Chapter 15).",
  },
  {
    id: 1_735_903,
    name: "Bad Breath",
    description: "Inflict poison, silence, and sleep. Costs 2 ATB.",
    howToLearn: "Get hit by a Malboro's Bad Breath in Chadley's combat simulator. Bring Esuna.",
  },
]);

export const ENEMY_SKILL_PREREQUISITE =
  "Equip the Enemy Skill materia (Battle Intel Report 16, then buy it from Chadley for 100 gil) and get hit by the move.";

// Chapter 14 Resolutions Witnessed: stfStory110_SLU5A_{Tifa,Barret,Aerith}RootClear.
export interface FlaggedName {
  readonly flag: number;
  readonly name: string;
}
export const CHAPTER_14_RESOLUTIONS: readonly FlaggedName[] = Object.freeze([
  { flag: 6244, name: "Tifa" },
  { flag: 6245, name: "Barret" },
  { flag: 6246, name: "Aerith" },
]);

// Chapter titles as the game shows them (its localisation table, checked against the chapter select).
export const CHAPTER_TITLES: Readonly<Record<number, string>> = Object.freeze({
  1: "The Destruction of Mako Reactor 1", 2: "Fateful Encounters", 3: "Home Sweet Slum", 4: "Mad Dash",
  5: "Dogged Pursuit", 6: "Light the Way", 7: "A Trap Is Sprung", 8: "Budding Bodyguard",
  9: "The Town That Never Sleeps", 10: "Rough Waters", 11: "Haunted", 12: "Fight for Survival",
  13: "A Broken World", 14: "In Search of Hope", 15: "The Day Midgar Stood Still", 16: "The Belly of the Beast",
  17: "Deliverance from Chaos", 18: "Destiny's Crossroads",
});

// Dresses: stfSeeChangeCloth_00.._08 (flags 150-158), one per dress, interleaved
// by character column (Cloud 0, Tifa 1, Aerith 2) across three dress slots.
// Looks and requirements are the ones the FF7R Dress Tracker cross-checked
// (IGN, Final Fantasy Wiki, Game8, Fextralife, PowerPyx).
export const SEEN_DRESS_FIRST_FLAG = 150;
export interface Dress {
  readonly look: string;
  readonly hint: string;
}
export interface DressCharacter {
  readonly id: "cloud" | "tifa" | "aerith";
  readonly label: string;
  /** Its index within each dress slot's three flags. */
  readonly column: 0 | 1 | 2;
  readonly dresses: readonly Dress[];
}
export const DRESSES: readonly DressCharacter[] = Object.freeze([
  {
    id: "cloud", label: "Cloud's Dresses Obtained", column: 0,
    dresses: [
      { look: "Basic black", hint: "Chapter 9: do none of the side quests (finishing either quest set changes the dress)." },
      { look: "Blue corset", hint: "Chapter 9: Chocobo Sam's set: Burning Thighs, The Party Never Stops, A Dynamite Body (play his coin toss, pick the Poor Man's Massage)." },
      { look: "Purple with tiara", hint: "Chapter 9: Madam M's set: Burning Thighs, The Price of Thievery, Shears' Counterattack (skip Sam's coin toss, pick the Expensive Massage)." },
    ],
  },
  {
    id: "tifa", label: "Tifa's Dresses Obtained", column: 1,
    dresses: [
      { look: "Violet (refined)", hint: "Chapter 3: skip “Alone at Last”, or answer “Something refined”." },
      { look: "Leopard cheongsam", hint: "Chapter 3: do all 6 side quests, then answer “Something… sporty?” in “Alone at Last”." },
      { look: "Black kimono", hint: "Chapter 3: do all 6 side quests, then answer “Something exotic?” in “Alone at Last”." },
    ],
  },
  {
    id: "aerith", label: "Aerith's Dresses Obtained", column: 2,
    dresses: [
      { look: "Light pink", hint: "Chapter 8: do 0–2 of the 6 side quests (rank C)." },
      { look: "Pink halter", hint: "Chapter 8: do 3–5 of the 6 side quests (rank B)." },
      { look: "Red gown", hint: "Chapter 8: do all 6 side quests (rank A)." },
    ],
  },
]);
