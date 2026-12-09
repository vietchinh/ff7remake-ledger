// Pure functions: save bytes in, plain report values out. No DOM, no I/O.
import { BATTLE_REPORTS } from "./data/battle-reports.js";
import { COLOSSEUM_COURSES } from "./data/colosseum.js";
import { ENEMY_AREAS } from "./data/enemy-areas.js";
import { ENEMY_BOOK } from "./data/enemy-book.js";
import { HARD_CHAPTERS } from "./data/hard-chapters.js";
import { MANUSCRIPTS } from "./data/manuscripts.js";
import { MUSIC_DISCS } from "./data/music-discs.js";
import { ODD_JOBS } from "./data/odd-jobs.js";
import { WEAPONS } from "./data/weapons.js";
import { enemyIntelEntry } from "./enemy-names.js";
import { ITEM_HINTS } from "./hints.js";
import {
  BATTLE_LOG_ENTRIES, CHAPTER_14_RESOLUTIONS, CHAPTER_TITLES, DRESSES, ENEMY_RECORD_BITS, ENEMY_SKILLS,
  SAVE_LAYOUT, SEEN_DRESS_FIRST_FLAG,
} from "./save-format.js";

export class SaveFormatError extends Error {}

/** The little-endian uint32 at `offset` (the Uint8Array may be a view with a non-zero byteOffset). */
const uint32At = (bytes, offset) => new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, true);

/** @param {Uint8Array} bytes @returns {Uint8Array} the same bytes, proven to be a slot save */
export function requireSlotSave(bytes) {
  const { size, magic, magicOffset, versionOffset, version } = SAVE_LAYOUT;
  const found = String.fromCharCode(...bytes.subarray(magicOffset, magicOffset + magic.length));
  if (bytes.length !== size || found !== magic) {
    throw new SaveFormatError(
      "This isn't an FF7 Remake Intergrade PC slot save. Choose an ff7remake0NN.sav file, " +
        "not ff7remakecommon.sav or ff7remakedevice.sav.",
    );
  }
  const foundVersion = uint32At(bytes, versionOffset);
  if (foundVersion !== version) {
    throw new SaveFormatError(
      `This save has format version ${foundVersion}, but only version ${version} (the current PC release) can be read. ` +
        "The game itself ignores the progress in saves of other versions.",
    );
  }
  return bytes;
}

/**
 * Likely an INTERmission (Yuffie episode) save: no main-game chapter is being
 * played (every main-game save seen has one chapter-started flag set) and the
 * area byte is past the main game's.
 */
export function isIntermissionSave(bytes) {
  return mainGameChapterStarted(bytes) === undefined && bytes[SAVE_LAYOUT.areaOffset] >= SAVE_LAYOUT.firstIntermissionAreaByte;
}

const CHAPTER_NUMBERS = Object.keys(CHAPTER_TITLES).map(Number);

/**
 * The chapter being played: its "chapter started" flag (right during Chapter
 * Select replays too), else the area byte; null when neither is a
 * main-game chapter.
 */
const mainGameChapterStarted = (bytes) =>
  CHAPTER_NUMBERS.find((n) => isStoryFlagSet(bytes, SAVE_LAYOUT.chapterStartedFirstFlag + n - 1));

export function currentChapter(bytes) {
  const started = mainGameChapterStarted(bytes);
  const fromByte = bytes[SAVE_LAYOUT.areaOffset] + 1;
  return started ?? (CHAPTER_TITLES[fromByte] ? fromByte : null);
}

/** "Chapter 10", or null when the save is not in a main-game chapter. */
export function chapterLabel(bytes) {
  const chapter = currentChapter(bytes);
  return chapter ? `Chapter ${chapter}` : null;
}

/** The learned enemy-skill IDs: uint32 little-endian, ending at the first 0. */
export function learnedSkillIds(bytes) {
  const { learnedSkillsOffset, learnedSkillsCapacity } = SAVE_LAYOUT;
  const ids = Array.from({ length: learnedSkillsCapacity }, (_, i) => uint32At(bytes, learnedSkillsOffset + i * 4));
  const end = ids.indexOf(0);
  return new Set(end === -1 ? ids : ids.slice(0, end));
}

/** An enemy record: uint32 flags, then uint32 number defeated (little-endian). */
export function enemyRecord(bytes, recordIndex) {
  const offset = SAVE_LAYOUT.enemyRecordsOffset + recordIndex * SAVE_LAYOUT.enemyRecordSize;
  return { flags: uint32At(bytes, offset), defeated: uint32At(bytes, offset + 4) };
}

/** The battle log entries this record has achieved, in the game's order. */
export function battleLog(record) {
  return {
    defeated: record.defeated,
    achieved: BATTLE_LOG_ENTRIES.filter((entry) => (record.flags & ENEMY_RECORD_BITS[entry.id]) !== 0).map((entry) => entry.id),
  };
}

// Enemies without a known number go last.
const byIntelNumber = (a, b) => (a.number ?? Infinity) - (b.number ?? Infinity);

const countDone = (items) => items.filter((item) => item.done).length;

/** A Play Log row: done/total plus the items behind it, each marked done or not. */
function playLogRow(id, label, items, done = countDone(items)) {
  return { id, label, done, total: items.length, items };
}

function enemySkillsRow(bytes) {
  const learned = learnedSkillIds(bytes);
  return playLogRow("enemy-skills", "Enemy Skills Learned",
    ENEMY_SKILLS.map((skill) => ({ ...skill, done: learned.has(skill.id) })));
}

function enemyBookRow(bytes, id, label, bit) {
  const items = ENEMY_BOOK.map(([key, recordIndex]) => {
    const record = enemyRecord(bytes, recordIndex);
    const entry = enemyIntelEntry(key);
    return { key, ...entry, areas: ENEMY_AREAS[entry.number] ?? [], done: (record.flags & bit) !== 0, battleLog: battleLog(record) };
  });
  return playLogRow(id, label, items.toSorted(byIntelNumber));
}

/** Story flag n is bit n%8 of byte storyFlagsOffset + n/8 (the game's permanent flag bitfield). */
export function isStoryFlagSet(bytes, flag) {
  return ((bytes[SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)] >> (flag & 7)) & 1) === 1;
}

/** Item ID -> count held, summed over the inventory entries (the game sums them the same way). */
export function inventoryCounts(bytes) {
  const { inventoryOffset, inventoryCapacity, inventoryEntrySize } = SAVE_LAYOUT;
  const entries = Array.from({ length: inventoryCapacity }, (_, i) => {
    const entry = inventoryOffset + i * inventoryEntrySize;
    return { id: uint32At(bytes, entry + 8), count: uint32At(bytes, entry + 12) };
  });
  return entries.filter((entry) => entry.count > 0)
    .reduce((counts, entry) => counts.set(entry.id, (counts.get(entry.id) ?? 0) + entry.count), new Map());
}

const pad3 = (n) => String(n).padStart(3, "0");
const withHint = (item) => ({ ...item, hint: item.hint ?? ITEM_HINTS[item.name] });

function flagRow(bytes, id, label, items) {
  return playLogRow(id, label, items.map((item) => withHint({ ...item, done: isStoryFlagSet(bytes, item.flag) })));
}

function battleReportsRow(bytes) {
  return flagRow(bytes, "battle-reports", "Battle Intel Reports Completed",
    BATTLE_REPORTS.map(([number, flag, name, condition]) => ({ number: pad3(number), flag, name, hint: condition })));
}

// One table feeds two rows: venue 0 is Corneo's Colosseum, venue 1 Chadley's
// Shinra Combat Simulator. INTERmission-only courses are not counted in the main game.
function colosseumRow(bytes, id, label, venue) {
  const courses = COLOSSEUM_COURSES.filter(([, courseVenue, intermissionOnly]) => courseVenue === venue && !intermissionOnly);
  return flagRow(bytes, id, label, courses.map(([flag, , , name]) => ({ flag, name })));
}

function oddJobsRow(bytes) {
  return flagRow(bytes, "odd-jobs", "Odd Jobs Completed",
    ODD_JOBS.map(([chapter, flag, name]) => ({ flag, name, note: `Chapter ${chapter}` })));
}

/** Inventory items, each with the count held; an item is done once it is held. */
function heldItems(bytes, items) {
  const counts = inventoryCounts(bytes);
  return items.map((item) => {
    const count = counts.get(item.id) ?? 0;
    return withHint({ ...item, count, done: count > 0 });
  });
}

// The game's count (0x140b07f00) adds the quantity held of each manuscript, not
// the number of distinct ones, and prints it unclamped next to the row count
// (0x140b07e40). Mirror that: done is the summed quantity.
function manuscriptsRow(bytes) {
  const items = heldItems(bytes, MANUSCRIPTS.map(([id, name, owner]) => ({ id, name, note: owner })));
  return playLogRow("manuscripts", "Manuscripts Obtained", items, items.reduce((sum, item) => sum + item.count, 0));
}

// Disc titles carry their jukebox number ("14. Main Theme of FFVII"): split it off as the item number.
function musicDisc([id, title]) {
  const [, number, name] = title.match(/^(\d+)\. (.*)$/) ?? [null, null, title];
  return { id, number: number && pad3(number), name };
}

function musicDiscsRow(bytes) {
  return playLogRow("music-discs", "Music Discs Collected", heldItems(bytes, MUSIC_DISCS.map(musicDisc)));
}

function weaponAbilitiesRow(bytes) {
  return flagRow(bytes, "weapon-abilities", "Weapon Abilities Learned",
    WEAPONS.map(([character, flag, name, learn]) => ({
      flag, name, note: character, mastery: learn === "---" ? null : learn,
    })));
}

function dressRow(bytes, character) {
  return flagRow(bytes, `dresses-${character.id}`, character.label,
    character.dresses.map((dress, slot) => ({
      flag: SEEN_DRESS_FIRST_FLAG + 3 * slot + character.column, name: `Dress ${slot + 1} · ${dress.look}`, hint: dress.hint,
    })));
}

function chapter14Row(bytes) {
  return flagRow(bytes, "chapter-14", "Chapter 14 Resolutions Witnessed", CHAPTER_14_RESOLUTIONS);
}

function hardChaptersRow(bytes) {
  return flagRow(bytes, "hard-chapters", "Chapters Cleared on Hard Difficulty",
    HARD_CHAPTERS.map(([chapter, flag]) => ({ flag, number: pad3(chapter), name: `Chapter ${chapter}: ${CHAPTER_TITLES[chapter]}` })));
}

/**
 * @param {Uint8Array} bytes raw contents of an ff7remake0NN.sav file
 * @returns {{story: "main" | "intermission", chapterLabel: string | null, rows: object[]}}
 *   INTERmission saves get no rows: the game counts different things for them (its
 *   second Play Log table), which are not decoded yet.
 */
export function buildPlayLogReport(bytes) {
  const save = requireSlotSave(bytes);
  if (isIntermissionSave(save)) {
    return { story: "intermission", chapterLabel: "INTERmission", rows: [] };
  }
  // Rows in the order of the in-game Play Log (menu_mainmenu_playlog_item_000..014).
  return {
    story: "main",
    chapterLabel: chapterLabel(save),
    rows: [
      battleReportsRow(save),
      colosseumRow(save, "colosseum", "Colosseum Challenges Completed", 0),
      colosseumRow(save, "combat-simulator", "Shinra Combat Simulation Battles Completed", 1),
      oddJobsRow(save),
      enemyBookRow(save, "enemy-intel", "Enemy Intel Collected", ENEMY_RECORD_BITS.intelCollected),
      enemyBookRow(save, "enemies-assessed", "Enemies Assessed", ENEMY_RECORD_BITS.assessed),
      enemySkillsRow(save),
      manuscriptsRow(save),
      musicDiscsRow(save),
      weaponAbilitiesRow(save),
      ...DRESSES.map((character) => dressRow(save, character)),
      chapter14Row(save),
      hardChaptersRow(save),
    ],
  };
}
