// A compact real-save fixture: only the byte ranges the Play Log report reads,
// stored as {hex offset: base64} runs of non-zero bytes. Everything else in the
// rebuilt save is zero. Carve one with scripts/carve-save-fixture.ts.
import { SAVE_LAYOUT, SEEN_DRESS_FIRST_FLAG } from "../../src/core/save-format.ts";
import { CHAPTER_14_RESOLUTIONS, PLAYLOG_LAYOUT } from "../../src/features/playlog/catalogue.ts";
import { BATTLE_REPORTS } from "../../src/features/playlog/data/battle-reports.ts";
import { COLOSSEUM_COURSES } from "../../src/features/playlog/data/colosseum.ts";
import { ENEMY_BOOK } from "../../src/features/playlog/data/enemy-book.ts";
import { HARD_CHAPTERS } from "../../src/features/playlog/data/hard-chapters.ts";
import { ODD_JOBS } from "../../src/features/playlog/data/odd-jobs.ts";
import { WEAPONS } from "../../src/features/playlog/data/weapons.ts";

/** Runs of non-zero bytes: {"0x…" offset: base64 bytes}. */
export type SaveFixture = Readonly<Record<string, string>>;

/** A [start, end) byte range. */
type ByteRange = readonly [start: number, end: number];

const HEADER_END = 0x30; // magic 0x10, version 0x20, chapter 0x28
/** Zero runs shorter than this stay inside a run, so a fixture has fewer, longer runs. */
const MAX_ZERO_GAP = 8;

const storyFlags = [
  ...BATTLE_REPORTS.map(([, flag]) => flag), ...COLOSSEUM_COURSES.map(([flag]) => flag),
  ...ODD_JOBS.map(([, flag]) => flag), ...WEAPONS.map(([, flag]) => flag), ...HARD_CHAPTERS.map(([, flag]) => flag),
  ...CHAPTER_14_RESOLUTIONS.map(({ flag }) => flag), SEEN_DRESS_FIRST_FLAG + 8,
];

/** The byte ranges of a slot save that buildPlayLogReport reads (derived from SAVE_LAYOUT and the catalogues). */
export function readRanges(): ByteRange[] {
  const L = { ...SAVE_LAYOUT, ...PLAYLOG_LAYOUT };
  const maxRecord = Math.max(...ENEMY_BOOK.map(([, index]) => index));
  return [
    [0, HEADER_END],
    // Per inventory entry only the item ID (+8) and count (+0xc); +0 looks like an acquisition timestamp.
    ...Array.from({ length: L.inventoryCapacity }, (_, i) => L.inventoryOffset + i * L.inventoryEntrySize + 8)
      .map((start): ByteRange => [start, start + 8]),
    [L.learnedSkillsOffset, L.learnedSkillsOffset + L.learnedSkillsCapacity * 4],
    [L.storyFlagsOffset, L.storyFlagsOffset + (Math.max(...storyFlags) >> 3) + 1],
    [L.enemyRecordsOffset, L.enemyRecordsOffset + (maxRecord + 1) * L.enemyRecordSize],
  ];
}

/** The end (exclusive) of the run starting at the non-zero byte `start`: its last non-zero byte before a long zero gap, plus one. */
function runEnd(bytes: Uint8Array, start: number, rangeEnd: number): number {
  let lastNonZero = start;
  for (let j = start; j < rangeEnd && j - lastNonZero <= MAX_ZERO_GAP; j += 1) {
    if (bytes[j] !== 0) lastNonZero = j;
  }
  return lastNonZero + 1;
}

/** The [start, end) runs of non-zero bytes in one range. */
function nonZeroRuns(bytes: Uint8Array, [start, end]: ByteRange): ByteRange[] {
  const runs: ByteRange[] = [];
  let i = start;
  while (i < end) {
    if (bytes[i] === 0) {
      i += 1;
    } else {
      const stop = runEnd(bytes, i, end);
      runs.push([i, stop]);
      i = stop;
    }
  }
  return runs;
}

/** Non-zero runs of the read ranges, as {"0x…": base64}. Runs closer than 8 bytes are merged. */
export function carve(bytes: Uint8Array): SaveFixture {
  return Object.fromEntries(readRanges()
    .flatMap((range) => nonZeroRuns(bytes, range))
    .map(([start, end]) => [`0x${start.toString(16)}`, Buffer.from(bytes.subarray(start, end)).toString("base64")]));
}

/** A fixture parsed from JSON text, checked to be an object of base64 strings. */
export function parseFixture(json: string): SaveFixture {
  const parsed: unknown = JSON.parse(json);
  if (typeof parsed !== "object" || parsed === null || Object.values(parsed).some((value) => typeof value !== "string")) {
    throw new TypeError("A save fixture is a JSON object of base64 strings.");
  }
  return parsed as SaveFixture;
}

/** A full-size slot save with the fixture's runs filled in. */
export function rebuild(runs: SaveFixture): Uint8Array {
  const bytes = new Uint8Array(SAVE_LAYOUT.size);
  Object.entries(runs).forEach(([offset, base64]) => { bytes.set(Buffer.from(base64, "base64"), Number(offset)); });
  return bytes;
}
