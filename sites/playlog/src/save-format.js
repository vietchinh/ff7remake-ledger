// Layout of an FF7 Remake Intergrade (PC) slot save, for the Play Log rows we
// have decoded. Found by reading the game's Play Log code (UEndMainPlaylogList)
// and data tables in memory; each row below was checked against the in-game
// Play Log on 2026-12-06.

export const SAVE_LAYOUT = Object.freeze({
  size: 9_434_752,
  magic: "RESD",
  magicOffset: 0x10,
  chapterOffset: 0x28, // 0-based chapter number
  learnedSkillsOffset: 0x425f0, // up to 100 x uint32 skill IDs, 0-terminated
  learnedSkillsCapacity: 100,
  enemyRecordsOffset: 0x42f94, // one 8-byte record per enemy book index
  enemyRecordSize: 8,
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

// Battle log entries in the order the game lists them.
export const BATTLE_LOG_ENTRIES = Object.freeze([
  { id: "assessed", label: "Assessed", mask: 0x02 },
  { id: "staggered", label: "Staggered", mask: 0x20 },
  { id: "partCrippled", label: "Part Crippled", mask: 0x200000 },
  { id: "weaknessExploited", label: "Weakness Exploited", mask: 0xfffc0 },
  { id: "struckByLimitBreak", label: "Struck by Limit Break", mask: 0x100000 },
  { id: "skillLearned", label: "Skill Learned", mask: 0x400000 },
]);

// Play Log "Enemy Skills Learned": the four LearningSkill rows. Names and
// descriptions are the game's own text; "how to learn" comes from guides
// (RPGSite, PowerPyx, GameRant, Inverse, Game8, GameWith, Fextralife).
export const ENEMY_SKILLS = Object.freeze([
  {
    id: 1728964,
    name: "Self-Destruct",
    description: "Deal a large amount of damage to enemies in the surrounding area while incapacitating self. Costs 2 ATB.",
    howToLearn: "Get hit by a Smogger's self-destruct (Chapter 14, or Chadley's combat simulator). Also Bomb in Corneo's Colosseum.",
  },
  {
    id: 554509,
    name: "Spirit Siphon",
    description: "Drain HP from surrounding enemies. Costs 2 ATB.",
    howToLearn: "Get hit by a Phantom's Essence Drain (Chapter 14, “Missing Children”).",
  },
  {
    id: 785011,
    name: "Algid Aura",
    description: "Imbue with a magical aura that deals ice damage on contact.",
    howToLearn: "Get hit by a Cerulean Drake's Icy Aura (Chapter 3 “Just Flew In from the Graveyard”, or Chapter 15).",
  },
  {
    id: 1735903,
    name: "Bad Breath",
    description: "Inflict poison, silence, and sleep. Costs 2 ATB.",
    howToLearn: "Get hit by a Malboro's Bad Breath in Chadley's combat simulator. Bring Esuna.",
  },
]);

export const ENEMY_SKILL_PREREQUISITE =
  "Equip the Enemy Skill materia (Battle Intel Report 16, then buy it from Chadley for 100 gil) and get hit by the move.";
