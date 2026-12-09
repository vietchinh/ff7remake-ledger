// Every Play Log row: order, totals and done counts from synthetic saves, plus
// INTERmission handling and the hint table.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chapterLabel, requireSlotSave, storyFlags, type SlotSave } from "../../../src/core/save.ts";
import { PLAYLOG_LAYOUT } from "../../../src/features/playlog/catalogue.ts";
import { BATTLE_REPORTS } from "../../../src/features/playlog/data/battle-reports.ts";
import { COLOSSEUM_COURSES } from "../../../src/features/playlog/data/colosseum.ts";
import { ITEM_HINTS } from "../../../src/features/playlog/data/hints.ts";
import { MANUSCRIPTS } from "../../../src/features/playlog/data/manuscripts.ts";
import { MUSIC_DISCS } from "../../../src/features/playlog/data/music-discs.ts";
import { ODD_JOBS } from "../../../src/features/playlog/data/odd-jobs.ts";
import { WEAPONS } from "../../../src/features/playlog/data/weapons.ts";
import { buildPlayLogReport, inventoryCounts, type PlayLogReport, type PlayLogRow } from "../../../src/features/playlog/report.ts";
import { makeSlotSave } from "../../fixtures/slot-save.ts";

interface SaveContents {
  readonly flags?: readonly number[];
  /** Inventory entries as [item ID, count]. */
  readonly items?: readonly (readonly [id: number, count: number])[];
  readonly areaByte?: number;
}

// A blank slot save with the given story flags set and inventory entries.
function makeSave({ flags = [], items = [], areaByte = 9 }: SaveContents = {}): SlotSave {
  const bytes = makeSlotSave({ flags, areaByte });
  const view = new DataView(bytes.buffer);
  items.forEach(([id, count], i) => {
    const entry = PLAYLOG_LAYOUT.inventoryOffset + i * PLAYLOG_LAYOUT.inventoryEntrySize;
    view.setUint32(entry + 8, id, true);
    view.setUint32(entry + 12, count, true);
  });
  return requireSlotSave(bytes);
}

/** The chapter badge the page shell shows for this save. */
const labelOf = (bytes: Uint8Array): string | null => chapterLabel(requireSlotSave(bytes));

type RowOf<Row, Id> = Row extends { readonly id: infer RowId } ? (Id extends RowId ? Row : never) : never;

function rowById<Id extends PlayLogRow["id"]>(report: PlayLogReport, id: Id): RowOf<PlayLogRow, Id> {
  const row = report.rows.find((candidate) => candidate.id === id);
  assert.ok(row, `no row ${id}`);
  return row as RowOf<PlayLogRow, Id>;
}

// stfBattleReport_Clear_01..19: every Battle Intel Report but the last.
const REPORTS_1_TO_19 = Array.from({ length: 19 }, (_, i) => 8101 + i);
const summary = (row: PlayLogRow): string => `${String(row.done)}/${String(row.total)}`;
const countsPer = <Key extends string>(groups: Partial<Record<Key, readonly unknown[]>>): [string, number | undefined][] =>
  Object.entries<readonly unknown[] | undefined>(groups).map(([key, list]) => [key, list?.length]);

test("rows follow the in-game Play Log order (item 000..014)", () => {
  assert.deepEqual(buildPlayLogReport(makeSave()).rows.map((row) => row.label), [
    "Battle Intel Reports Completed", "Colosseum Challenges Completed", "Shinra Combat Simulation Battles Completed",
    "Odd Jobs Completed", "Enemy Intel Collected", "Enemies Assessed", "Enemy Skills Learned", "Manuscripts Obtained",
    "Music Discs Collected", "Weapon Abilities Learned", "Cloud's Dresses Obtained", "Tifa's Dresses Obtained",
    "Aerith's Dresses Obtained", "Chapter 14 Resolutions Witnessed", "Chapters Cleared on Hard Difficulty",
  ]);
});

test("maximums match the game's Play Log", () => {
  const totals = buildPlayLogReport(makeSave()).rows.map((row) => `${row.id}:${String(row.total)}`);
  assert.deepEqual(totals, [
    "battle-reports:20", "colosseum:11", "combat-simulator:15", "odd-jobs:26", "enemy-intel:115",
    "enemies-assessed:115", "enemy-skills:4", "manuscripts:56", "music-discs:31", "weapon-abilities:24",
    "dresses-cloud:3", "dresses-tifa:3", "dresses-aerith:3", "chapter-14:3", "hard-chapters:18",
  ]);
});

test("story flag n is bit n%8 of byte 0x42780 + n/8", () => {
  const save = requireSlotSave(makeSave({ flags: [8101] }));
  assert.equal(save[0x42780 + 1012], 0b10_0000);
  assert.ok(storyFlags(save)(8101));
  assert.ok(!storyFlags(save)(8100));
});

test("inventory counts are summed per item ID and empty entries ignored", () => {
  const counts = inventoryCounts(requireSlotSave(makeSave({ items: [[316, 1], [257, 1], [316, 2], [999, 0]] })));
  assert.deepEqual([...counts], [[316, 3], [257, 1]]);
});

test("battle intel reports: the user's 19/20, Bahamut missing (stfBattleReport_Clear_01..20)", () => {
  const row = rowById(buildPlayLogReport(makeSave({ flags: REPORTS_1_TO_19 })), "battle-reports");
  assert.equal(summary(row), "19/20");
  assert.deepEqual(row.items.filter((i) => !i.done).map((i) => [i.number, i.name, i.hint]),
    [["020", "Combat Simulation: Bahamut", "Defeat Bahamut."]]);
  assert.ok(BATTLE_REPORTS.every(([, , , condition]) => !condition.includes("<count")));
});

test("colosseum vs combat simulator: the user's 11/11 and 6/15", () => {
  const userFlags = [2350, 2356, 2362, 2368, 2374, 2351, 2357, 2363, 2369, 2383, 2375, // Corneo's Colosseum
    2382, 2352, 2358, 2364, 2376, 2384]; // Shinra Combat Simulator
  const report = buildPlayLogReport(makeSave({ flags: userFlags }));
  assert.equal(summary(rowById(report, "colosseum")), "11/11");
  assert.equal(summary(rowById(report, "combat-simulator")), "6/15");
  assert.ok(rowById(report, "combat-simulator").items.every((i) => !i.name.startsWith("Yuffie")));
  assert.equal(COLOSSEUM_COURSES.filter(([, , intermissionOnly]) => intermissionOnly).length, 3);
});

test("odd jobs: 26 jobs over chapters 3, 8, 9, 14, listed by chapter then flag number", () => {
  const row = rowById(buildPlayLogReport(makeSave({ flags: [7069, 7394] })), "odd-jobs");
  assert.equal(summary(row), "2/26");
  // The game keeps them in an unordered set, so the catalogue sorts them (not a game order).
  const listed = ODD_JOBS.map(([chapter, flag]): readonly [number, number] => [chapter, flag]);
  assert.deepEqual(listed, listed.toSorted(([c1, f1], [c2, f2]) => c1 - c2 || f1 - f2));
  assert.deepEqual(Object.groupBy(ODD_JOBS, ([chapter]) => chapter)[9]?.map(([, , name]) => name),
    ["The Price of Thievery", "A Dynamite Body", "Burning Thighs", "The Party Never Stops", "Shears' Counterattack"]);
  assert.equal(row.items.find((i) => i.name === "Rat Problem")?.note, "Chapter 3");
});

test("manuscripts: the user's 13/56 from the inventory, owner from the Item category byte", () => {
  const owned = [316, 317, 318, 331, 332, 333, 334, 346, 347, 348, 361, 362, 363];
  const items = owned.map((id) => [id, 1] as const);
  const row = rowById(buildPlayLogReport(makeSave({ items })), "manuscripts");
  assert.equal(summary(row), "13/56");
  assert.deepEqual(row.items.filter((i) => i.name.endsWith("Vol. XIV")).map((i) => i.note), ["Cloud", "Barret", "Tifa", "Aerith"]);
  assert.equal(MANUSCRIPTS.length, 56);
  assert.deepEqual(countsPer(Object.groupBy(MANUSCRIPTS, ([, , owner]) => owner)),
    [["Cloud", 14], ["Barret", 14], ["Tifa", 14], ["Aerith", 14]]);
});

test("manuscripts: done is the summed quantity, like the game's count (not distinct volumes)", () => {
  const row = rowById(buildPlayLogReport(makeSave({ items: [[316, 2], [317, 1], [317, 1]] })), "manuscripts");
  assert.equal(summary(row), "4/56");
  assert.deepEqual(row.items.filter((i) => i.done).map((i) => [i.id, i.count]), [[316, 2], [317, 2]]);
});

test("INTERmission saves (area byte >= 20) get a notice instead of main-game rows", () => {
  [20, 21, 22].forEach((areaByte) => {
    const save = makeSave({ areaByte, flags: REPORTS_1_TO_19 });
    assert.deepEqual(buildPlayLogReport(save), { story: "intermission", rows: [] });
    assert.equal(labelOf(save), "INTERmission");
  });
});

test("a main-game save whose area byte is 20+ is still main game when a chapter-started flag is set", () => {
  const save = makeSave({ areaByte: 20, flags: [813] });
  assert.equal(buildPlayLogReport(save).story, "main");
  assert.equal(labelOf(save), "Chapter 14");
});

test("chapter label: a Chapter Select replay is read from the chapter-started flag, not the area byte", () => {
  // A real Chapter 14 replay save had byte 8 (the Chapter 8/9/14 area) and flag 800 + 13.
  assert.equal(labelOf(makeSave({ areaByte: 8, flags: [813] })), "Chapter 14");
  assert.equal(labelOf(makeSave({ areaByte: 8, flags: [800] })), "Chapter 1");
});

test("chapter label: main-game chapters only", () => {
  assert.equal(labelOf(makeSave({ areaByte: 0 })), "Chapter 1");
  assert.equal(labelOf(makeSave({ areaByte: 17 })), "Chapter 18");
  assert.equal(labelOf(makeSave({ areaByte: 18 })), null);
  assert.equal(buildPlayLogReport(makeSave({ areaByte: 18 })).story, "main");
});

test("music discs: jukebox number split from the title", () => {
  const items = MUSIC_DISCS.slice(0, 30).map(([id]) => [id, 1] as const);
  const row = rowById(buildPlayLogReport(makeSave({ items })), "music-discs");
  assert.equal(summary(row), "30/31");
  assert.deepEqual(row.items.filter((i) => !i.done).map((i) => [i.number, i.name]), [["031", "Scarlet's Theme"]]);
});

test("weapon abilities: 24 weapons, 6 per character, mastery text from the game", () => {
  const row = rowById(buildPlayLogReport(makeSave({ flags: [50] })), "weapon-abilities");
  assert.equal(summary(row), "1/24");
  assert.deepEqual(countsPer(Object.groupBy(WEAPONS, ([who]) => who)),
    [["Cloud", 6], ["Barret", 6], ["Tifa", 6], ["Aerith", 6]]);
  assert.equal(row.items.find((i) => i.name === "Iron Blade")?.mastery, "Strike three or more enemies.");
  assert.equal(row.items.find((i) => i.name === "Buster Sword")?.mastery, null);
});

test("dresses: stfSeeChangeCloth_00..08 interleaved by character", () => {
  const report = buildPlayLogReport(makeSave({ flags: [150, 153, 151] }));
  assert.equal(summary(rowById(report, "dresses-cloud")), "2/3");
  assert.equal(summary(rowById(report, "dresses-tifa")), "1/3");
  assert.equal(summary(rowById(report, "dresses-aerith")), "0/3");
  assert.equal(rowById(report, "dresses-cloud").items[2]?.name, "Dress 3 · Purple with tiara");
});

test("chapter 14 resolutions and hard chapters: the user's 1/3 and 1/18", () => {
  const report = buildPlayLogReport(makeSave({ flags: [6244, 102] }));
  assert.equal(summary(rowById(report, "chapter-14")), "1/3");
  assert.deepEqual(rowById(report, "chapter-14").items.filter((i) => !i.done).map((i) => i.name), ["Barret", "Aerith"]);
  const hard = rowById(report, "hard-chapters");
  assert.equal(summary(hard), "1/18");
  assert.equal(hard.items[13]?.name, "Chapter 14: In Search of Hope");
});

test("every hint is keyed by a name the report actually uses", () => {
  const names = new Set(buildPlayLogReport(makeSave()).rows.flatMap((row) => row.items.map((item) => item.name)));
  assert.deepEqual(Object.keys(ITEM_HINTS).filter((name) => !names.has(name)), []);
  const missingDisc = rowById(buildPlayLogReport(makeSave()), "music-discs").items.find((i) => i.name === "Stamp");
  assert.match(missingDisc?.hint ?? "", /^Ch5/);
});
