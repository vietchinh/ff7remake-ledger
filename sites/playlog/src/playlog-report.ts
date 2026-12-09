// Pure functions: save bytes in, plain report values out. No DOM, no I/O.
import { BATTLE_REPORTS } from "./data/battle-reports.ts";
import { COLOSSEUM_COURSES, type ColosseumCourse } from "./data/colosseum.ts";
import { ENEMY_AREAS } from "./data/enemy-areas.ts";
import { ENEMY_BOOK } from "./data/enemy-book.ts";
import { HARD_CHAPTERS } from "./data/hard-chapters.ts";
import { MANUSCRIPTS } from "./data/manuscripts.ts";
import { MUSIC_DISCS, type MusicDisc } from "./data/music-discs.ts";
import { ODD_JOBS } from "./data/odd-jobs.ts";
import { WEAPONS } from "./data/weapons.ts";
import { enemyIntelEntry } from "./enemy-names.ts";
import { ITEM_HINTS } from "./hints.ts";
import {
  BATTLE_LOG_ENTRIES, CHAPTER_14_RESOLUTIONS, CHAPTER_TITLES, DRESSES, ENEMY_RECORD_BITS, ENEMY_SKILLS,
  SAVE_LAYOUT, SEEN_DRESS_FIRST_FLAG,
  type BattleLogEntryId, type DressCharacter, type EnemySkill,
} from "./save-format.ts";

export class SaveFormatError extends Error {}

/**
 * Bytes that passed requireSlotSave: exactly SAVE_LAYOUT.size long with the
 * right magic and version, so every offset in SAVE_LAYOUT lies inside them.
 */
export type SlotSave = Uint8Array & { readonly slotSaveBrand: unique symbol };

/** The little-endian uint32 at `offset` (the Uint8Array may be a view with a non-zero byteOffset). */
const uint32At = (bytes: Uint8Array, offset: number): number =>
  new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, true);

/** The byte at `offset`; a RangeError past the end, which a SlotSave read at a SAVE_LAYOUT offset never reaches. */
const byteAt = (bytes: Uint8Array, offset: number): number =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint8(offset);

/** The same bytes, proven to be a slot save. */
export function requireSlotSave(bytes: Uint8Array): SlotSave {
  const { size, magic, magicOffset, versionOffset, version } = SAVE_LAYOUT;
  const found = String.fromCodePoint(...bytes.subarray(magicOffset, magicOffset + magic.length));
  if (found !== magic || bytes.length !== size) {
    throw new SaveFormatError(
      "This isn't an FF7 Remake Intergrade PC slot save. Choose an ff7remake0NN.sav file, " +
        "not ff7remakecommon.sav or ff7remakedevice.sav.",
    );
  }
  const foundVersion = uint32At(bytes, versionOffset);
  if (foundVersion !== version) {
    throw new SaveFormatError(
      `This save has format version ${String(foundVersion)}, but only version ${String(version)} (the current PC release) can be read. ` +
        "The game itself ignores the progress in saves of other versions.",
    );
  }
  return bytes as SlotSave;
}

/** Story flag n is bit n%8 of byte storyFlagsOffset + n/8 (the game's permanent flag bitfield). */
export function isStoryFlagSet(save: SlotSave, flag: number): boolean {
  return ((byteAt(save, SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)) >> (flag & 7)) & 1) === 1;
}

const CHAPTER_NUMBERS = Object.keys(CHAPTER_TITLES).map(Number);

/** The main-game chapter whose "chapter started" flag is set (right during Chapter Select replays too), if any. */
const mainGameChapterStarted = (save: SlotSave): number | undefined =>
  CHAPTER_NUMBERS.find((n) => isStoryFlagSet(save, SAVE_LAYOUT.chapterStartedFirstFlag + n - 1));

/**
 * Likely an INTERmission (Yuffie episode) save: no main-game chapter is being
 * played (every main-game save seen has one chapter-started flag set) and the
 * area byte is past the main game's.
 */
export function isIntermissionSave(save: SlotSave): boolean {
  return mainGameChapterStarted(save) === undefined && byteAt(save, SAVE_LAYOUT.areaOffset) >= SAVE_LAYOUT.firstIntermissionAreaByte;
}

/**
 * The chapter being played: its "chapter started" flag, else the area byte;
 * null when neither is a main-game chapter.
 */
export function currentChapter(save: SlotSave): number | null {
  const started = mainGameChapterStarted(save);
  const fromByte = byteAt(save, SAVE_LAYOUT.areaOffset) + 1;
  return started ?? (Object.hasOwn(CHAPTER_TITLES, fromByte) ? fromByte : null);
}

/** "Chapter 10", or null when the save is not in a main-game chapter. */
export function chapterLabel(save: SlotSave): string | null {
  const chapter = currentChapter(save);
  return chapter ? `Chapter ${String(chapter)}` : null;
}

/** The learned enemy-skill IDs: uint32 little-endian, ending at the first 0. */
export function learnedSkillIds(save: SlotSave): Set<number> {
  const { learnedSkillsOffset, learnedSkillsCapacity } = SAVE_LAYOUT;
  const ids = Array.from({ length: learnedSkillsCapacity }, (_, i) => uint32At(save, learnedSkillsOffset + i * 4));
  const end = ids.indexOf(0);
  return new Set(end === -1 ? ids : ids.slice(0, end));
}

export interface EnemyRecord {
  /** Bits of ENEMY_RECORD_BITS. */
  readonly flags: number;
  readonly defeated: number;
}

/** An enemy record: uint32 flags, then uint32 number defeated (little-endian). */
export function enemyRecord(save: SlotSave, recordIndex: number): EnemyRecord {
  const offset = SAVE_LAYOUT.enemyRecordsOffset + recordIndex * SAVE_LAYOUT.enemyRecordSize;
  return { flags: uint32At(save, offset), defeated: uint32At(save, offset + 4) };
}

export interface BattleLog {
  readonly defeated: number;
  /** In the game's order. */
  readonly achieved: readonly BattleLogEntryId[];
}

/** The battle log entries this record has achieved, in the game's order. */
export function battleLog(record: EnemyRecord): BattleLog {
  return {
    defeated: record.defeated,
    achieved: BATTLE_LOG_ENTRIES.filter((entry) => (record.flags & ENEMY_RECORD_BITS[entry.id]) !== 0).map((entry) => entry.id),
  };
}

/** Item ID -> count held, summed over the inventory entries (the game sums them the same way). */
export function inventoryCounts(save: SlotSave): Map<number, number> {
  const { inventoryOffset, inventoryCapacity, inventoryEntrySize } = SAVE_LAYOUT;
  const entries = Array.from({ length: inventoryCapacity }, (_, i) => {
    const entry = inventoryOffset + i * inventoryEntrySize;
    return { id: uint32At(save, entry + 8), count: uint32At(save, entry + 12) };
  });
  return entries.filter((entry) => entry.count > 0)
    .reduce((counts, entry) => counts.set(entry.id, (counts.get(entry.id) ?? 0) + entry.count), new Map<number, number>());
}

/** What every listed item has: a name, whether it is done, and a cross-checked "how to get" hint if there is one. */
export interface PlayLogItem {
  readonly name: string;
  readonly done: boolean;
  readonly hint: string | undefined;
  /** Zero-padded list number ("007") where the game shows one; null for a disc title without one. */
  readonly number?: string | null;
  /** Its group: a chapter or a character. */
  readonly note?: string;
  /** The game's ability mastery condition (weapons); null when the ability is known from the start. */
  readonly mastery?: string | null;
}

/** An item counted by a story flag. */
export interface FlagItem extends PlayLogItem {
  readonly flag: number;
}

/** An item counted by holding it. */
export interface HeldItem extends PlayLogItem {
  readonly id: number;
  readonly count: number;
}

export interface EnemyItem {
  readonly key: string;
  readonly number: number | null;
  readonly name: string;
  readonly areas: readonly string[];
  readonly done: boolean;
  readonly battleLog: BattleLog;
}

export interface EnemySkillItem extends EnemySkill {
  readonly done: boolean;
}

/** A Play Log row: done/total plus the items behind it, each marked done or not. */
export interface Row<Id extends string, Item> {
  readonly id: Id;
  readonly label: string;
  readonly done: number;
  readonly total: number;
  readonly items: readonly Item[];
}

export type EnemySkillsRow = Row<"enemy-skills", EnemySkillItem>;
export type EnemyRow = Row<"enemy-intel" | "enemies-assessed", EnemyItem>;
export type HeldItemRow = Row<"manuscripts" | "music-discs", HeldItem>;
export type FlagItemRow = Row<
  | "battle-reports" | "colosseum" | "combat-simulator" | "odd-jobs" | "weapon-abilities"
  | `dresses-${DressCharacter["id"]}` | "chapter-14" | "hard-chapters",
  FlagItem
>;
export type PlayLogRow = EnemySkillsRow | EnemyRow | HeldItemRow | FlagItemRow;

export interface PlayLogReport {
  readonly story: "main" | "intermission";
  readonly chapterLabel: string | null;
  readonly rows: readonly PlayLogRow[];
}

interface RowHeading<Id extends string> {
  readonly id: Id;
  readonly label: string;
}

const countDone = (items: readonly { readonly done: boolean }[]): number => items.filter((item) => item.done).length;

function playLogRow<Id extends string, Item extends { readonly done: boolean }>({ id, label }: RowHeading<Id>, items: readonly Item[]): Row<Id, Item> {
  return { id, label, done: countDone(items), total: items.length, items };
}

function enemySkillsRow(save: SlotSave): EnemySkillsRow {
  const learned = learnedSkillIds(save);
  return playLogRow({ id: "enemy-skills", label: "Enemy Skills Learned" },
    ENEMY_SKILLS.map((skill) => ({ ...skill, done: learned.has(skill.id) })));
}

// Enemies without a known number go last.
const byIntelNumber = (a: EnemyItem, b: EnemyItem): number => (a.number ?? Infinity) - (b.number ?? Infinity);

const enemyAreas = (number: number | null): readonly string[] => (number === null ? [] : ENEMY_AREAS[number] ?? []);

function enemyBookRow(save: SlotSave, heading: RowHeading<EnemyRow["id"]> & { readonly bit: number }): EnemyRow {
  const items = ENEMY_BOOK.map(([key, recordIndex]): EnemyItem => {
    const record = enemyRecord(save, recordIndex);
    const entry = enemyIntelEntry(key);
    return { key, ...entry, areas: enemyAreas(entry.number), done: (record.flags & heading.bit) !== 0, battleLog: battleLog(record) };
  });
  return playLogRow(heading, items.toSorted(byIntelNumber));
}

const pad3 = (n: number | string): string => String(n).padStart(3, "0");

const withHint = <Item extends { readonly name: string; readonly hint?: string }>(item: Item): Omit<Item, "hint"> & { readonly hint: string | undefined } =>
  ({ ...item, hint: item.hint ?? ITEM_HINTS[item.name] });

/** What a flag row is built from: an item without its done state, and with an optional hint of its own. */
type FlagSource = Omit<FlagItem, "done" | "hint"> & { readonly hint?: string };

function flagRow(save: SlotSave, heading: RowHeading<FlagItemRow["id"]>, items: readonly FlagSource[]): FlagItemRow {
  return playLogRow(heading, items.map((item) => withHint({ ...item, done: isStoryFlagSet(save, item.flag) })));
}

function battleReportsRow(save: SlotSave): FlagItemRow {
  return flagRow(save, { id: "battle-reports", label: "Battle Intel Reports Completed" },
    BATTLE_REPORTS.map(([number, flag, name, condition]) => ({ number: pad3(number), flag, name, hint: condition })));
}

// One table feeds two rows: venue 0 is Corneo's Colosseum, venue 1 Chadley's
// Shinra Combat Simulator. INTERmission-only courses are not counted in the main game.
function colosseumRow(save: SlotSave, heading: RowHeading<"colosseum" | "combat-simulator"> & { readonly venue: ColosseumCourse[1] }): FlagItemRow {
  const courses = COLOSSEUM_COURSES.filter(([, courseVenue, intermissionOnly]) => courseVenue === heading.venue && !intermissionOnly);
  return flagRow(save, heading, courses.map(([flag, , , name]) => ({ flag, name })));
}

function oddJobsRow(save: SlotSave): FlagItemRow {
  return flagRow(save, { id: "odd-jobs", label: "Odd Jobs Completed" },
    ODD_JOBS.map(([chapter, flag, name]) => ({ flag, name, note: `Chapter ${String(chapter)}` })));
}

/** What a held-item row is built from: an item without its count and done state. */
type HeldSource = Omit<HeldItem, "count" | "done" | "hint">;

/** Inventory items, each with the count held; an item is done once it is held. */
function heldItems(save: SlotSave, items: readonly HeldSource[]): HeldItem[] {
  const counts = inventoryCounts(save);
  return items.map((item) => {
    const count = counts.get(item.id) ?? 0;
    return withHint({ ...item, count, done: count > 0 });
  });
}

// The game's count (0x140b07f00) adds the quantity held of each manuscript, not
// the number of distinct ones, and prints it unclamped next to the row count
// (0x140b07e40). Mirror that: done is the summed quantity.
function manuscriptsRow(save: SlotSave): HeldItemRow {
  const items = heldItems(save, MANUSCRIPTS.map(([id, name, owner]) => ({ id, name, note: owner })));
  return { ...playLogRow({ id: "manuscripts", label: "Manuscripts Obtained" }, items), done: items.reduce((sum, item) => sum + item.count, 0) };
}

const JUKEBOX_TITLE = /^(\d+)\. (.*)$/;

// Disc titles carry their jukebox number ("14. Main Theme of FFVII"): split it off as the item number.
function musicDisc([id, title]: MusicDisc): HeldSource {
  const [, number, name] = JUKEBOX_TITLE.exec(title) ?? [];
  return number === undefined || name === undefined ? { id, number: null, name: title } : { id, number: pad3(number), name };
}

function musicDiscsRow(save: SlotSave): HeldItemRow {
  return playLogRow({ id: "music-discs", label: "Music Discs Collected" }, heldItems(save, MUSIC_DISCS.map((disc) => musicDisc(disc))));
}

function weaponAbilitiesRow(save: SlotSave): FlagItemRow {
  return flagRow(save, { id: "weapon-abilities", label: "Weapon Abilities Learned" },
    WEAPONS.map(([character, flag, name, learn]) => ({
      flag, name, note: character, mastery: learn === "---" ? null : learn,
    })));
}

function dressRow(save: SlotSave, character: DressCharacter): FlagItemRow {
  return flagRow(save, { id: `dresses-${character.id}`, label: character.label },
    character.dresses.map((dress, slot) => ({
      flag: SEEN_DRESS_FIRST_FLAG + 3 * slot + character.column, name: `Dress ${String(slot + 1)} · ${dress.look}`, hint: dress.hint,
    })));
}

function chapter14Row(save: SlotSave): FlagItemRow {
  return flagRow(save, { id: "chapter-14", label: "Chapter 14 Resolutions Witnessed" }, CHAPTER_14_RESOLUTIONS);
}

function hardChaptersRow(save: SlotSave): FlagItemRow {
  return flagRow(save, { id: "hard-chapters", label: "Chapters Cleared on Hard Difficulty" },
    HARD_CHAPTERS.map(([chapter, flag]) => ({ flag, number: pad3(chapter), name: `Chapter ${String(chapter)}: ${String(CHAPTER_TITLES[chapter])}` })));
}

/**
 * The Play Log of the raw contents of an ff7remake0NN.sav file. INTERmission
 * saves get no rows: the game counts different things for them (its second
 * Play Log table), which are not decoded yet.
 */
export function buildPlayLogReport(bytes: Uint8Array): PlayLogReport {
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
      colosseumRow(save, { id: "colosseum", label: "Colosseum Challenges Completed", venue: 0 }),
      colosseumRow(save, { id: "combat-simulator", label: "Shinra Combat Simulation Battles Completed", venue: 1 }),
      oddJobsRow(save),
      enemyBookRow(save, { id: "enemy-intel", label: "Enemy Intel Collected", bit: ENEMY_RECORD_BITS.intelCollected }),
      enemyBookRow(save, { id: "enemies-assessed", label: "Enemies Assessed", bit: ENEMY_RECORD_BITS.assessed }),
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
