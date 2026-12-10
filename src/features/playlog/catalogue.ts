// The Play Log's own save offsets and small hand-written catalogues (the
// generated ones are in data/). Found by reading the game's Play Log code
// (UEndMainPlaylogList) and data tables in memory; each row was checked against
// the values the in-game Play Log screen rendered (2026-12-06 and 2026-12-08).

import type { ChapterNumber } from "../../core/save-format.ts";
import type { GatedText } from "../../core/spoiler-gate.ts";

// Offsets only the Play Log reads; the shared ones are in core/save-format.ts.
export const PLAYLOG_LAYOUT = Object.freeze({
  learnedSkillsOffset: 0x425f0, // up to 100 x uint32 skill IDs, 0-terminated
  learnedSkillsCapacity: 100,
  enemyRecordsOffset: 0x42f94, // one 8-byte record per enemy book index
  enemyRecordSize: 8,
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
  /** Parts that name a later chapter show only with it. */
  readonly howToLearn: GatedText;
  /**
   * The first chapter a first playthrough can learn it in: the Enemy Skill
   * materia comes in Chapter 13, so this is the first chance after that
   * (PowerPyx's enemy skill list), not where the enemy is first met.
   */
  readonly chapter: ChapterNumber;
  /** Learnable only on Hard (after the ending). */
  readonly requiresClear?: boolean;
}
export const ENEMY_SKILLS: readonly EnemySkill[] = Object.freeze([
  {
    id: 1_728_964,
    name: "Self-Destruct",
    description: "Deal a large amount of damage to enemies in the surrounding area while incapacitating self. Costs 2 ATB.",
    howToLearn: [
      { chapter: 14, text: "Get hit by a Smogger's or Bomb's self-destruct (Chapter 14)" },
      { chapter: 16, text: ", or in Chadley's combat simulator" },
      { chapter: 14, text: "." },
    ],
    chapter: 14,
  },
  {
    id: 554_509,
    name: "Spirit Siphon",
    description: "Drain HP from surrounding enemies. Costs 2 ATB.",
    howToLearn: "Get hit by a Phantom's Essence Drain (Chapter 14, “Missing Children”).",
    chapter: 14,
  },
  {
    id: 785_011,
    name: "Algid Aura",
    description: "Imbue with a magical aura that deals ice damage on contact.",
    howToLearn: [
      { chapter: 15, text: "Get hit by a Cerulean Drake's Icy Aura (Chapter 15)." },
      // The Chapter 3 drake is only reachable with the materia through Chapter Select.
      { chapter: 15, requiresClear: true, text: " On a cleared save, also Chapter 3 “Just Flew In from the Graveyard” via Chapter Select." },
    ],
    chapter: 15,
  },
  {
    id: 1_735_903,
    name: "Bad Breath",
    description: "Inflict poison, silence, and sleep. Costs 2 ATB.",
    howToLearn: "Get hit by a Malboro's Bad Breath in Chadley's combat simulator. Bring Esuna.",
    chapter: 17,
    requiresClear: true,
  },
]);

// Q-05: provisional Ch13 (Battle Intel Report 16 and the materia), see the in-game check in the audit notes.
export const ENEMY_SKILL_PREREQUISITE: GatedText = [
  { chapter: 13, text: "Equip the Enemy Skill materia (Battle Intel Report 16, then buy it from Chadley for 100 gil) and get hit by the move." },
];

/** The Play Log's rows, by id, in the game's order. */
export type PlayLogRowId =
  | "battle-reports" | "colosseum" | "combat-simulator" | "odd-jobs" | "enemy-intel" | "enemies-assessed" | "enemy-skills"
  | "manuscripts" | "music-discs" | "weapon-abilities" | `dresses-${DressCharacter["id"]}` | "chapter-14" | "hard-chapters";

/**
 * When a row shows at all. Its label names a system, venue or scene, so the row
 * waits for the chapter that brings it (even the generic ones: Chadley, odd
 * jobs and music discs all start in Chapter 3); a shown row keeps the game's
 * total. `requiresClear`: only a cleared game has it. `seenOnceDone`: under
 * "seen", only once one of its items is done. Rows not listed show from Chapter 1.
 */
export interface RowGate {
  readonly chapter: ChapterNumber;
  readonly requiresClear?: boolean;
  readonly seenOnceDone?: boolean;
}
// The dresses are first seen at the very end of Chapter 9, whatever decides them earlier.
export const DRESS_CHAPTER: ChapterNumber = 9;
// Its label names Chapter 14's scenes.
export const CHAPTER_14_RESOLUTIONS_CHAPTER: ChapterNumber = 14;
const DRESS_ROW: RowGate = { chapter: DRESS_CHAPTER, seenOnceDone: true };
export const ROW_GATES: Readonly<Partial<Record<PlayLogRowId, RowGate>>> = Object.freeze({
  "battle-reports": { chapter: 3 },
  "colosseum": { chapter: 9 },
  "combat-simulator": { chapter: 16 },
  "odd-jobs": { chapter: 3 },
  // Q-05: provisional Ch13 (the Enemy Skill materia), see the in-game check in the audit notes.
  "enemy-skills": { chapter: 13 },
  "music-discs": { chapter: 3 },
  "dresses-cloud": DRESS_ROW,
  "dresses-tifa": DRESS_ROW,
  "dresses-aerith": DRESS_ROW,
  "chapter-14": { chapter: CHAPTER_14_RESOLUTIONS_CHAPTER },
  "hard-chapters": { chapter: 1, requiresClear: true },
});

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

// Dresses: one row per character; each dress's flag is seenDressFlag(column,
// slot) in core/save.ts. Looks and requirements are the ones the Outfits tab
// (features/dresses/catalogue.ts) cross-checked (IGN, Final Fantasy Wiki, Game8,
// Fextralife, PowerPyx). Kept separate because features never import each
// other, and the Play Log words each hint to stand alone ("Chapter 9: …").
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
