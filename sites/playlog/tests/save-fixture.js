// A compact real-save fixture: only the byte ranges the Play Log report reads,
// stored as {hex offset: base64} runs of non-zero bytes. Everything else in the
// rebuilt save is zero. Carve one with scripts/carve-save-fixture.js.
import { BATTLE_REPORTS } from "../src/data/battle-reports.js";
import { COLOSSEUM_COURSES } from "../src/data/colosseum.js";
import { ENEMY_BOOK } from "../src/data/enemy-book.js";
import { HARD_CHAPTERS } from "../src/data/hard-chapters.js";
import { ODD_JOBS } from "../src/data/odd-jobs.js";
import { WEAPONS } from "../src/data/weapons.js";
import { CHAPTER_14_RESOLUTIONS, SAVE_LAYOUT, SEEN_DRESS_FIRST_FLAG } from "../src/save-format.js";

const HEADER_END = 0x30; // magic 0x10, version 0x20, chapter 0x28

const storyFlags = [
  ...BATTLE_REPORTS.map(([, flag]) => flag), ...COLOSSEUM_COURSES.map(([flag]) => flag),
  ...ODD_JOBS.map(([, flag]) => flag), ...WEAPONS.map(([, flag]) => flag), ...HARD_CHAPTERS.map(([, flag]) => flag),
  ...CHAPTER_14_RESOLUTIONS.map(({ flag }) => flag), SEEN_DRESS_FIRST_FLAG + 8,
];

/** [start, end) byte ranges of a slot save that buildPlayLogReport reads (derived from SAVE_LAYOUT and the catalogues). */
export function readRanges() {
  const L = SAVE_LAYOUT;
  const maxRecord = Math.max(...ENEMY_BOOK.map(([, index]) => index));
  return [
    [0, HEADER_END],
    // Per inventory entry only the item ID (+8) and count (+0xc); +0 looks like an acquisition timestamp.
    ...Array.from({ length: L.inventoryCapacity }, (_, i) => L.inventoryOffset + i * L.inventoryEntrySize + 8)
      .map((start) => [start, start + 8]),
    [L.learnedSkillsOffset, L.learnedSkillsOffset + L.learnedSkillsCapacity * 4],
    [L.storyFlagsOffset, L.storyFlagsOffset + (Math.max(...storyFlags) >> 3) + 1],
    [L.enemyRecordsOffset, L.enemyRecordsOffset + (maxRecord + 1) * L.enemyRecordSize],
  ];
}

/** Non-zero runs of the read ranges, as {"0x…": base64}. Runs closer than 8 bytes are merged. */
export function carve(bytes) {
  const runs = {};
  readRanges().forEach(([start, end]) => {
    let i = start;
    while (i < end) {
      if (bytes[i] === 0) { i += 1; continue; }
      let j = i;
      let lastNonZero = i;
      while (j < end && j - lastNonZero <= 8) { if (bytes[j] !== 0) lastNonZero = j; j += 1; }
      runs[`0x${i.toString(16)}`] = Buffer.from(bytes.subarray(i, lastNonZero + 1)).toString("base64");
      i = lastNonZero + 1;
    }
  });
  return runs;
}

/** A full-size slot save with the fixture's runs filled in. */
export function rebuild(runs) {
  const bytes = new Uint8Array(SAVE_LAYOUT.size);
  Object.entries(runs).forEach(([offset, base64]) => bytes.set(Buffer.from(base64, "base64"), Number(offset)));
  return bytes;
}
