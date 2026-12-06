// Pure functions: save bytes in, plain report values out. No DOM, no I/O.
import { ENEMY_AREAS } from "./data/enemy-areas.js";
import { ENEMY_BOOK } from "./data/enemy-book.js";
import { enemyIntelEntry } from "./enemy-names.js";
import { BATTLE_LOG_ENTRIES, ENEMY_RECORD_BITS, ENEMY_SKILLS, SAVE_LAYOUT } from "./save-format.js";

export class SaveFormatError extends Error {}

/** @param {Uint8Array} bytes @returns {Uint8Array} the same bytes, proven to be a slot save */
export function requireSlotSave(bytes) {
  const { size, magic, magicOffset } = SAVE_LAYOUT;
  const found = String.fromCharCode(...bytes.subarray(magicOffset, magicOffset + magic.length));
  if (bytes.length !== size || found !== magic) {
    throw new SaveFormatError(
      "This isn't an FF7 Remake Intergrade PC slot save. Choose an ff7remake0NN.sav file, " +
        "not ff7remakecommon.sav or ff7remakedevice.sav.",
    );
  }
  return bytes;
}

/** The learned enemy-skill IDs: uint32 little-endian, ending at the first 0. */
export function learnedSkillIds(bytes) {
  const { learnedSkillsOffset, learnedSkillsCapacity } = SAVE_LAYOUT;
  const view = new DataView(bytes.buffer, bytes.byteOffset + learnedSkillsOffset, learnedSkillsCapacity * 4);
  const ids = Array.from({ length: learnedSkillsCapacity }, (_, i) => view.getUint32(i * 4, true));
  const end = ids.indexOf(0);
  return new Set(end === -1 ? ids : ids.slice(0, end));
}

/** An enemy record: uint32 flags, then uint32 number defeated (little-endian). */
export function enemyRecord(bytes, recordIndex) {
  const offset = SAVE_LAYOUT.enemyRecordsOffset + recordIndex * SAVE_LAYOUT.enemyRecordSize;
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, SAVE_LAYOUT.enemyRecordSize);
  return { flags: view.getUint32(0, true), defeated: view.getUint32(4, true) };
}

/** The battle log entries this record has achieved, in the game's order. */
export function battleLog(record) {
  return {
    defeated: record.defeated,
    achieved: BATTLE_LOG_ENTRIES.filter((entry) => (record.flags & entry.mask) !== 0).map((entry) => entry.id),
  };
}

// Enemies without a known number go last.
const byIntelNumber = (a, b) => (a.number ?? Infinity) - (b.number ?? Infinity);

/** A Play Log row: done/total plus the items behind it, each marked done or not. */
function playLogRow(id, label, items) {
  return { id, label, done: items.filter((item) => item.done).length, total: items.length, items };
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

/** @param {Uint8Array} bytes raw contents of an ff7remake0NN.sav file */
export function buildPlayLogReport(bytes) {
  const save = requireSlotSave(bytes);
  return {
    chapter: save[SAVE_LAYOUT.chapterOffset] + 1,
    rows: [
      enemyBookRow(save, "enemy-intel", "Enemy Intel Collected", ENEMY_RECORD_BITS.intelCollected),
      enemyBookRow(save, "enemies-assessed", "Enemies Assessed", ENEMY_RECORD_BITS.assessed),
      enemySkillsRow(save),
    ],
  };
}
