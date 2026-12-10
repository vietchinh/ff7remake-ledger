// Pure functions: a validated SlotSave and the spoiler gate in, plain report
// values out. No DOM, no I/O.
//
// Spoilers: an item is seen once done (an enemy once its intel is collected,
// for the Battle Log too), and each item has the chapter it first appears in;
// the shared gate (core/spoiler-gate.ts) decides which items show. Every row
// keeps the game's own done/total whatever is shown. Rows whose label names a
// later chapter's content (a character's dresses, Chapter 14) show only once
// the gate shows that chapter.
import { isIntermissionSave, seenDressFlag, storyFlags, uint32At, type FlagTest, type SlotSave } from "../../core/save.ts";
import { chapterShown, shownItems, shownText, type GatedText, type ItemChapter, type SpoilerGate } from "../../core/spoiler-gate.ts";
import { BATTLE_REPORTS } from "./data/battle-reports.ts";
import { COLOSSEUM_COURSES, type ColosseumCourse } from "./data/colosseum.ts";
import { ENEMY_AREAS } from "./data/enemy-areas.ts";
import { ENEMY_BOOK } from "./data/enemy-book.ts";
import { HARD_CHAPTERS } from "./data/hard-chapters.ts";
import { ITEM_HINTS } from "./data/hints.ts";
import { MANUSCRIPTS } from "./data/manuscripts.ts";
import { MUSIC_DISCS, type MusicDisc } from "./data/music-discs.ts";
import { ODD_JOBS } from "./data/odd-jobs.ts";
import { WEAPONS } from "./data/weapons.ts";
import { enemyIntelEntry } from "./enemy-names.ts";
import {
  BATTLE_LOG_ENTRIES, CHAPTER_14_RESOLUTIONS, CHAPTER_14_RESOLUTIONS_CHAPTER, CHAPTER_TITLES, DRESSES, ENEMY_RECORD_BITS, ENEMY_SKILLS,
  PLAYLOG_LAYOUT,
  type BattleLogEntryId, type DressCharacter, type EnemySkill,
} from "./catalogue.ts";

/** The learned enemy-skill IDs: uint32 little-endian, ending at the first 0. */
export function learnedSkillIds(save: SlotSave): Set<number> {
  const { learnedSkillsOffset, learnedSkillsCapacity } = PLAYLOG_LAYOUT;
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
  const offset = PLAYLOG_LAYOUT.enemyRecordsOffset + recordIndex * PLAYLOG_LAYOUT.enemyRecordSize;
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
  const { inventoryOffset, inventoryCapacity, inventoryEntrySize } = PLAYLOG_LAYOUT;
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
  /** Counted by the game; also whether the item is seen, for the spoiler gate. */
  readonly done: boolean;
  /** Where it first appears. */
  readonly chapter: ItemChapter;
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
  readonly chapter: ItemChapter;
  readonly battleLog: BattleLog;
}

export interface EnemySkillItem extends Omit<EnemySkill, "howToLearn"> {
  /** As far as the spoiler gate shows it. */
  readonly howToLearn: string;
  readonly done: boolean;
}

/** Another tab that covers a row in depth. */
export type RelatedTab = "outfits" | "choices";

/** A Play Log row: the game's done/total plus the items the spoiler gate shows, each marked done or not. */
export interface Row<Id extends string, Item> {
  readonly id: Id;
  readonly label: string;
  /** The game's own counts, over every item, shown or not. */
  readonly done: number;
  readonly total: number;
  /** Every item is done, shown or not. */
  readonly complete: boolean;
  /** Only the items the gate shows. */
  readonly items: readonly Item[];
  /** The tab that covers this row, when it has something of it to show; else null. */
  readonly related: RelatedTab | null;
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
  readonly rows: readonly PlayLogRow[];
}

interface RowHeading<Id extends string> {
  readonly id: Id;
  readonly label: string;
  readonly related?: RelatedTab;
}

/** What the gate reads of an item: its chapter, and done as seen. */
interface Gated {
  readonly done: boolean;
  readonly chapter: ItemChapter;
}

const countDone = (items: readonly Gated[]): number => items.filter((item) => item.done).length;

function playLogRow<Id extends string, Item extends Gated>({ id, label, related }: RowHeading<Id>, gate: SpoilerGate, items: readonly Item[]): Row<Id, Item> {
  const shown = shownItems(gate, items, ({ chapter, done }) => ({ chapter, seen: done }));
  return {
    id, label, done: countDone(items), total: items.length, complete: items.every((item) => item.done),
    items: shown, related: related !== undefined && shown.length > 0 ? related : null,
  };
}

function enemySkillsRow(save: SlotSave, gate: SpoilerGate): EnemySkillsRow {
  const learned = learnedSkillIds(save);
  return playLogRow({ id: "enemy-skills", label: "Enemy Skills Learned" }, gate,
    ENEMY_SKILLS.map((skill) => ({ ...skill, howToLearn: shownText(gate, skill.howToLearn), done: learned.has(skill.id) })));
}

// Enemies without a known number go last.
const byIntelNumber = (a: EnemyItem, b: EnemyItem): number => (a.number ?? Infinity) - (b.number ?? Infinity);

const enemyAreas = (number: number | null): readonly string[] => (number === null ? [] : ENEMY_AREAS[number] ?? []);

function enemyBookRow(save: SlotSave, gate: SpoilerGate, heading: RowHeading<EnemyRow["id"]> & { readonly bit: number }): EnemyRow {
  const items = ENEMY_BOOK.map(([key, recordIndex, chapter]): EnemyItem => {
    const record = enemyRecord(save, recordIndex);
    const entry = enemyIntelEntry(key);
    return { key, ...entry, areas: enemyAreas(entry.number), done: (record.flags & heading.bit) !== 0, chapter, battleLog: battleLog(record) };
  });
  return playLogRow(heading, gate, items.toSorted(byIntelNumber));
}

/** A list number as the game prints it: "007". */
export const pad3 = (n: number | string): string => String(n).padStart(3, "0");

/** An item's own hint, else its cross-checked one, as far as the gate shows it; undefined when none shows. */
function hintShown(gate: SpoilerGate, item: { readonly name: string; readonly hint?: GatedText }): string | undefined {
  const hint = item.hint ?? ITEM_HINTS[item.name];
  return (hint === undefined ? "" : shownText(gate, hint)) || undefined;
}

const withHint = <Item extends { readonly name: string; readonly hint?: string }>(gate: SpoilerGate, item: Item): Omit<Item, "hint"> & { readonly hint: string | undefined } =>
  ({ ...item, hint: hintShown(gate, item) });

/** What a flag row is built from: an item without its done state, and with an optional hint of its own. */
type FlagSource = Omit<FlagItem, "done" | "hint"> & { readonly hint?: string };

/** The story flags and the gate: what every flag row reads. */
interface FlagRowSource {
  readonly isSet: FlagTest;
  readonly gate: SpoilerGate;
}

function flagRow({ isSet, gate }: FlagRowSource, heading: RowHeading<FlagItemRow["id"]>, items: readonly FlagSource[]): FlagItemRow {
  return playLogRow(heading, gate, items.map((item) => withHint(gate, { ...item, done: isSet(item.flag) })));
}

function battleReportsRow(source: FlagRowSource): FlagItemRow {
  return flagRow(source, { id: "battle-reports", label: "Battle Intel Reports Completed" },
    BATTLE_REPORTS.map(([number, flag, name, condition, chapter]) => ({ number: pad3(number), flag, name, hint: condition, chapter })));
}

// One table feeds two rows: venue 0 is Corneo's Colosseum, venue 1 Chadley's
// Shinra Combat Simulator. INTERmission-only courses are not counted in the main game.
function colosseumRow(source: FlagRowSource, heading: RowHeading<"colosseum" | "combat-simulator"> & { readonly venue: ColosseumCourse[1] }): FlagItemRow {
  const courses = COLOSSEUM_COURSES.filter(([, courseVenue, intermissionOnly]) => courseVenue === heading.venue && !intermissionOnly);
  return flagRow(source, heading, courses.map(([flag, , , name, chapter]) => ({ flag, name, chapter })));
}

function oddJobsRow(source: FlagRowSource): FlagItemRow {
  return flagRow(source, { id: "odd-jobs", label: "Odd Jobs Completed" },
    ODD_JOBS.map(([chapter, flag, name]) => ({ flag, name, note: `Chapter ${String(chapter)}`, chapter })));
}

/** What a held-item row is built from: an item without its count and done state. */
type HeldSource = Omit<HeldItem, "count" | "done" | "hint">;

/** Inventory items, each with the count held; an item is done once it is held. */
function heldItems(counts: ReadonlyMap<number, number>, gate: SpoilerGate, items: readonly HeldSource[]): HeldItem[] {
  return items.map((item) => {
    const count = counts.get(item.id) ?? 0;
    return withHint(gate, { ...item, count, done: count > 0 });
  });
}

// The game's count (0x140b07f00) adds the quantity held of each manuscript, not
// the number of distinct ones, and prints it unclamped next to the row count
// (0x140b07e40). Mirror that: done is the summed quantity.
function manuscriptsRow(counts: ReadonlyMap<number, number>, gate: SpoilerGate): HeldItemRow {
  const items = heldItems(counts, gate, MANUSCRIPTS.map(([id, name, owner, chapter]) => ({ id, name, note: owner, chapter })));
  return { ...playLogRow({ id: "manuscripts", label: "Manuscripts Obtained" }, gate, items), done: items.reduce((sum, item) => sum + item.count, 0) };
}

const JUKEBOX_TITLE = /^(\d+)\. (.*)$/;

// Disc titles carry their jukebox number ("14. Main Theme of FFVII"): split it off as the item number.
function musicDisc([id, title, chapter]: MusicDisc): HeldSource {
  const [, number, name] = JUKEBOX_TITLE.exec(title) ?? [];
  return number === undefined || name === undefined ? { id, number: null, name: title, chapter } : { id, number: pad3(number), name, chapter };
}

function musicDiscsRow(counts: ReadonlyMap<number, number>, gate: SpoilerGate): HeldItemRow {
  return playLogRow({ id: "music-discs", label: "Music Discs Collected" }, gate, heldItems(counts, gate, MUSIC_DISCS.map((disc) => musicDisc(disc))));
}

function weaponAbilitiesRow(source: FlagRowSource): FlagItemRow {
  return flagRow(source, { id: "weapon-abilities", label: "Weapon Abilities Learned" },
    WEAPONS.map(([character, flag, name, learn, chapter]) => ({
      flag, name, note: character, mastery: learn === "---" ? null : learn, chapter,
    })));
}

// The row names the character's dresses, so it shows only with the chapter that decides them.
function dressRows(source: FlagRowSource): FlagItemRow[] {
  return DRESSES.filter((character) => chapterShown(source.gate, character.chapter)).map((character) => dressRow(source, character));
}

function dressRow(source: FlagRowSource, character: DressCharacter): FlagItemRow {
  return flagRow(source, { id: `dresses-${character.id}`, label: character.label, related: "outfits" },
    character.dresses.map((dress, slot) => ({
      flag: seenDressFlag(character.column, slot), name: `Dress ${String(slot + 1)} · ${dress.look}`, hint: dress.hint, chapter: character.chapter,
    })));
}

// Its label names Chapter 14's scenes, so it shows only with that chapter.
function chapter14Rows(source: FlagRowSource): FlagItemRow[] {
  if (!chapterShown(source.gate, CHAPTER_14_RESOLUTIONS_CHAPTER)) return [];
  return [flagRow(source, { id: "chapter-14", label: "Chapter 14 Resolutions Witnessed", related: "choices" },
    CHAPTER_14_RESOLUTIONS.map((resolution) => ({ ...resolution, chapter: CHAPTER_14_RESOLUTIONS_CHAPTER })))];
}

// Each line names its chapter's title, so each is gated by its own chapter.
function hardChaptersRow(source: FlagRowSource): FlagItemRow {
  return flagRow(source, { id: "hard-chapters", label: "Chapters Cleared on Hard Difficulty" },
    HARD_CHAPTERS.map(([chapter, flag]) => ({ flag, number: pad3(chapter), name: `Chapter ${String(chapter)}: ${String(CHAPTER_TITLES[chapter])}`, chapter })));
}

/**
 * The save's Play Log, as far as the spoiler gate lets it show. INTERmission
 * saves get no rows: the game counts different things for them (its second
 * Play Log table), which are not decoded yet.
 */
export function buildPlayLogReport(save: SlotSave, gate: SpoilerGate): PlayLogReport {
  if (isIntermissionSave(save)) {
    return { story: "intermission", rows: [] };
  }
  const counts = inventoryCounts(save);
  const source = { isSet: storyFlags(save), gate };
  // Rows in the order of the in-game Play Log (menu_mainmenu_playlog_item_000..014).
  return {
    story: "main",
    rows: [
      battleReportsRow(source),
      colosseumRow(source, { id: "colosseum", label: "Colosseum Challenges Completed", venue: 0 }),
      colosseumRow(source, { id: "combat-simulator", label: "Shinra Combat Simulation Battles Completed", venue: 1 }),
      oddJobsRow(source),
      enemyBookRow(save, gate, { id: "enemy-intel", label: "Enemy Intel Collected", bit: ENEMY_RECORD_BITS.intelCollected }),
      enemyBookRow(save, gate, { id: "enemies-assessed", label: "Enemies Assessed", bit: ENEMY_RECORD_BITS.assessed }),
      enemySkillsRow(save, gate),
      manuscriptsRow(counts, gate),
      musicDiscsRow(counts, gate),
      weaponAbilitiesRow(source),
      ...dressRows(source),
      ...chapter14Rows(source),
      hardChaptersRow(source),
    ],
  };
}
