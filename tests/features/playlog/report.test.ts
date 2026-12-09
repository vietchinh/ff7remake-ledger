// The Play Log's save readers and the enemy rows: learned skills, enemy
// records, the enemy book, Enemy Intel names and areas, the Battle Log.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SAVE_LAYOUT } from "../../../src/core/save-format.ts";
import { requireSlotSave, SaveFormatError, type SlotSave } from "../../../src/core/save.ts";
import { ENEMY_RECORD_BITS, ENEMY_SKILLS, PLAYLOG_LAYOUT, type BattleLogEntryId } from "../../../src/features/playlog/catalogue.ts";
import { ENEMY_BOOK } from "../../../src/features/playlog/data/enemy-book.ts";
import { ENEMY_INTEL } from "../../../src/features/playlog/data/enemy-names-en.ts";
import { enemyIntelEntry } from "../../../src/features/playlog/enemy-names.ts";
import {
  battleLog, buildPlayLogReport, enemyRecord, learnedSkillIds,
  type PlayLogReport, type PlayLogRow,
} from "../../../src/features/playlog/report.ts";
import { makeSlotSave } from "../../fixtures/slot-save.ts";

interface SaveContents {
  readonly learnedSkills?: readonly number[];
  /** Record index -> uint32 flags. */
  readonly enemyFlags?: Readonly<Record<number, number>>;
  /** Record index -> number defeated. */
  readonly defeated?: Readonly<Record<number, number>>;
}

const recordOffset = (i: string): number => PLAYLOG_LAYOUT.enemyRecordsOffset + Number(i) * PLAYLOG_LAYOUT.enemyRecordSize;

function makeSave({ learnedSkills = [], enemyFlags = {}, defeated = {} }: SaveContents = {}): SlotSave {
  const bytes = makeSlotSave();
  const view = new DataView(bytes.buffer);
  learnedSkills.forEach((id, i) => { view.setUint32(PLAYLOG_LAYOUT.learnedSkillsOffset + i * 4, id, true); });
  Object.entries(enemyFlags).forEach(([i, flags]) => { view.setUint32(recordOffset(i), flags, true); });
  Object.entries(defeated).forEach(([i, count]) => { view.setUint32(recordOffset(i) + 4, count, true); });
  return requireSlotSave(bytes);
}

type RowOf<Row, Id> = Row extends { readonly id: infer RowId } ? (Id extends RowId ? Row : never) : never;

function rowById<Id extends PlayLogRow["id"]>(report: PlayLogReport, id: Id): RowOf<PlayLogRow, Id> {
  const row = report.rows.find((candidate) => candidate.id === id);
  assert.ok(row, `no row ${id}`);
  return row as RowOf<PlayLogRow, Id>;
}

test("rejects files that are not slot saves", () => {
  assert.throws(() => buildPlayLogReport(requireSlotSave(new Uint8Array(1056))), SaveFormatError);
});

test("rejects slot saves whose format version (uint32 at 0x20) isn't 7, like the game's flag reader", () => {
  [0, 6, 8, 0x107].forEach((version) => {
    const save = makeSlotSave();
    new DataView(save.buffer).setUint32(SAVE_LAYOUT.versionOffset, version, true);
    assert.throws(() => buildPlayLogReport(requireSlotSave(save)), (error) =>
      error instanceof SaveFormatError && error.message.includes(`version ${String(version)}`) && error.message.includes("version 7"));
  });
  assert.doesNotThrow(() => buildPlayLogReport(makeSave()));
});

test("the enemy book has the 115 counted enemies, no _Plus variants, unique records", () => {
  assert.equal(ENEMY_BOOK.length, 115);
  assert.ok(ENEMY_BOOK.every(([key]) => !key.endsWith("_Plus")));
  assert.equal(new Set(ENEMY_BOOK.map(([, index]) => index)).size, 115);
});

test("learned skill list stops at the first 0", () => {
  const ids = learnedSkillIds(requireSlotSave(makeSave({ learnedSkills: [554_509, 785_011, 0, 1_728_964] })));
  assert.deepEqual([...ids], [554_509, 785_011]);
});

test("enemy skills match the user's in-game 2/4 (Spirit Siphon + Algid Aura)", () => {
  const row = rowById(buildPlayLogReport(makeSave({ learnedSkills: [554_509, 785_011] })), "enemy-skills");
  assert.equal(row.done, 2);
  assert.equal(row.total, ENEMY_SKILLS.length);
  assert.deepEqual(row.items.filter((s) => !s.done).map((s) => s.name), ["Self-Destruct", "Bad Breath"]);
});

test("intel and assessed read bit 0 and bit 1 of each enemy record", () => {
  const [first, second] = ENEMY_BOOK.map(([, index]) => index);
  assert.ok(first !== undefined && second !== undefined);
  const save = makeSave({ enemyFlags: { [first]: ENEMY_RECORD_BITS.intelCollected | ENEMY_RECORD_BITS.assessed, [second]: ENEMY_RECORD_BITS.intelCollected } });
  const report = buildPlayLogReport(save);
  assert.equal(rowById(report, "enemy-intel").done, 2);
  assert.equal(rowById(report, "enemies-assessed").done, 1);
  assert.equal(rowById(report, "enemy-intel").total, 115);
});

test("enemy intel entries: number and English name, tidied fallback", () => {
  assert.deepEqual(enemyIntelEntry("EN2016_00_Morbol_Standard"), { number: 74, name: "Malboro" });
  assert.deepEqual(enemyIntelEntry("EN0008_04_Vice_UniqueStandard"), { number: 42, name: "Butch" });
  assert.deepEqual(enemyIntelEntry("EN2015_04_Bomb_Shadow").number, 101);
  assert.deepEqual(enemyIntelEntry("EN9999_00_SomeNewEnemy_Hard", {}), { number: null, name: "Some New Enemy (Hard)" });
});

test("every counted enemy has a unique intel number 1..115 and a unique name", () => {
  const entries = ENEMY_BOOK.map(([key]) => ENEMY_INTEL[key]);
  assert.ok(entries.every(Boolean));
  const known = entries.filter((entry) => entry !== undefined);
  assert.deepEqual(known.map(([n]) => n).toSorted((a, b) => a - b), Array.from({ length: 115 }, (_, i) => i + 1));
  assert.equal(new Set(known.map(([, name]) => name)).size, 115);
});

test("missing enemies are listed in Enemy Intel order", () => {
  const row = rowById(buildPlayLogReport(makeSave()), "enemy-intel");
  const numbers = row.items.map((item) => item.number ?? Infinity);
  assert.deepEqual(numbers, numbers.toSorted((a, b) => a - b));
});

test("battle log matches the user's in-game screens (record flags + defeated count)", () => {
  const screens: readonly (readonly [flags: number, defeated: number, shown: readonly BattleLogEntryId[]])[] = [
    // [flags from the save, defeated, entries shown in-game]
    [0x1040a3, 2, ["assessed", "staggered", "weaknessExploited", "struckByLimitBreak"]], // Hellhound
    [0x100023, 4, ["assessed", "staggered", "struckByLimitBreak"]], // Trypapolis
    [0x402063, 6, ["assessed", "staggered", "weaknessExploited", "skillLearned"]], // Phantom
    [0x110027, 3, ["assessed", "staggered", "weaknessExploited", "struckByLimitBreak"]], // Rude
    [0x208027, 1, ["assessed", "staggered", "partCrippled", "weaknessExploited"]], // Crab Warden
  ];
  screens.forEach(([flags, defeated, shown]) => { assert.deepEqual(battleLog({ flags, defeated }), { defeated, achieved: shown }); });
});

test("enemy records are read as uint32 flags + uint32 defeated", () => {
  const save = requireSlotSave(makeSave({ enemyFlags: { 5: 0x1040a3 }, defeated: { 5: 2 } }));
  assert.deepEqual(enemyRecord(save, 5), { flags: 0x1040a3, defeated: 2 });
});

test("areas come from the enemy's intel number (Hellhound #072)", () => {
  const row = rowById(buildPlayLogReport(makeSave()), "enemy-intel");
  assert.deepEqual(row.items.find((i) => i.name === "Hellhound")?.areas, ["Sector 6 Slums (Post Collapse)"]);
  assert.deepEqual(row.items.find((i) => i.name === "Weiss")?.areas, []);
});
