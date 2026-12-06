import { test } from "node:test";
import assert from "node:assert/strict";
import { ENEMY_BOOK } from "../src/data/enemy-book.js";
import { enemyDisplayName } from "../src/enemy-names.js";
import { ENEMY_NAMES_EN } from "../src/data/enemy-names-en.js";
import { buildPlayLogReport, learnedSkillIds, SaveFormatError } from "../src/playlog-report.js";
import { ENEMY_RECORD_BITS, ENEMY_SKILLS, SAVE_LAYOUT } from "../src/save-format.js";

function makeSave({ learnedSkills = [], enemyFlags = {} } = {}) {
  const bytes = new Uint8Array(SAVE_LAYOUT.size);
  bytes.set(new TextEncoder().encode(SAVE_LAYOUT.magic), SAVE_LAYOUT.magicOffset);
  const view = new DataView(bytes.buffer);
  learnedSkills.forEach((id, i) => view.setUint32(SAVE_LAYOUT.learnedSkillsOffset + i * 4, id, true));
  Object.entries(enemyFlags).forEach(([recordIndex, flags]) => {
    bytes[SAVE_LAYOUT.enemyRecordsOffset + Number(recordIndex) * SAVE_LAYOUT.enemyRecordSize] = flags;
  });
  return bytes;
}

const rowById = (report, id) => report.rows.find((row) => row.id === id);

test("rejects files that are not slot saves", () => {
  assert.throws(() => buildPlayLogReport(new Uint8Array(1056)), SaveFormatError);
});

test("the enemy book has the 115 counted enemies, no _Plus variants, unique records", () => {
  assert.equal(ENEMY_BOOK.length, 115);
  assert.ok(ENEMY_BOOK.every(([key]) => !key.endsWith("_Plus")));
  assert.equal(new Set(ENEMY_BOOK.map(([, index]) => index)).size, 115);
});

test("learned skill list stops at the first 0", () => {
  const ids = learnedSkillIds(makeSave({ learnedSkills: [554509, 785011, 0, 1728964] }));
  assert.deepEqual([...ids], [554509, 785011]);
});

test("enemy skills match the user's in-game 2/4 (Spirit Siphon + Algid Aura)", () => {
  const row = rowById(buildPlayLogReport(makeSave({ learnedSkills: [554509, 785011] })), "enemy-skills");
  assert.equal(row.done, 2);
  assert.equal(row.total, ENEMY_SKILLS.length);
  assert.deepEqual(row.items.filter((s) => !s.done).map((s) => s.name), ["Self-Destruct", "Bad Breath"]);
});

test("intel and assessed read bit 0 and bit 1 of each enemy record", () => {
  const [[, first], [, second]] = ENEMY_BOOK;
  const save = makeSave({ enemyFlags: { [first]: ENEMY_RECORD_BITS.intelCollected | ENEMY_RECORD_BITS.assessed, [second]: ENEMY_RECORD_BITS.intelCollected } });
  const report = buildPlayLogReport(save);
  assert.equal(rowById(report, "enemy-intel").done, 2);
  assert.equal(rowById(report, "enemies-assessed").done, 1);
  assert.equal(rowById(report, "enemy-intel").total, 115);
});

test("enemy names: game's English names, tidied internal name as fallback", () => {
  assert.equal(enemyDisplayName("EN2016_00_Morbol_Standard"), "Malboro");
  assert.equal(enemyDisplayName("EN1000_00_1stray_Standard"), "Sentry Ray");
  assert.equal(enemyDisplayName("SU0005_02_Bahamut_Praeco"), "Whisper Bahamut");
  assert.equal(enemyDisplayName("EN9999_00_SomeNewEnemy_Hard", {}), "Some New Enemy (Hard)");
});

test("every counted enemy has a unique English name", () => {
  const names = ENEMY_BOOK.map(([key]) => ENEMY_NAMES_EN[key]);
  assert.ok(names.every(Boolean));
  assert.equal(new Set(names).size, ENEMY_BOOK.length);
});
