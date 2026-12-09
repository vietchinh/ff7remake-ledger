import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDressReport,
  missingDresses,
  SaveFormatError,
  seenDressFlag,
  selectedChoice,
  upcomingOutcome,
} from "../src/dress-report.ts";
import { AERITH_RANK_FLAGS, SAVE_LAYOUT, TIFA_COSTUME_FLAGS } from "../src/save-format.ts";

const CLOUD = 0, TIFA = 1, AERITH = 2;

interface FakeSave {
  readonly chapter?: number;
  readonly flags?: readonly number[];
}

function setStoryFlag(bytes: Uint8Array, flag: number): void {
  const offset = SAVE_LAYOUT.storyFlagsOffset + (flag >> 3);
  bytes[offset] = (bytes[offset] ?? 0) | (1 << (flag & 7));
}

function makeSave({ chapter = 9, flags = [] }: FakeSave = {}): Uint8Array {
  const bytes = new Uint8Array(SAVE_LAYOUT.size);
  bytes.set(new TextEncoder().encode(SAVE_LAYOUT.magic), SAVE_LAYOUT.magicOffset);
  bytes[SAVE_LAYOUT.areaOffset] = chapter - 1;
  for (const flag of flags) setStoryFlag(bytes, flag);
  return bytes;
}

test("dress flags interleave characters across slots (stfSeeChangeCloth_00.._08 = bits 150..158)", () => {
  assert.equal(seenDressFlag(CLOUD, 0), 150);
  assert.equal(seenDressFlag(TIFA, 1), 154);
  assert.equal(seenDressFlag(AERITH, 2), 158);
});

test("rejects files that are not slot saves", () => {
  assert.throws(() => buildDressReport(new Uint8Array(1056)), SaveFormatError);
  const wrongMagic = makeSave();
  wrongMagic[SAVE_LAYOUT.magicOffset] = 0;
  assert.throws(() => buildDressReport(wrongMagic), SaveFormatError);
});

test("reports owned dresses per character (matches the user's 2/3 save)", () => {
  const save = makeSave({
    flags: [seenDressFlag(CLOUD, 1), seenDressFlag(CLOUD, 2), seenDressFlag(TIFA, 0), seenDressFlag(TIFA, 2),
      seenDressFlag(AERITH, 1), seenDressFlag(AERITH, 2)],
  });
  const report = buildDressReport(save);
  assert.equal(report.chapter, 9);
  assert.equal(report.ownedTotal, 6);
  assert.deepEqual(report.characters.map((c) => c.owned), [
    [false, true, true], [true, false, true], [false, true, true],
  ]);
  assert.deepEqual(missingDresses(report).map((m) => `${m.character} ${m.dress.label} ${m.dress.look}`), [
    "Cloud Dress 1 Basic black", "Tifa Dress 2 Leopard cheongsam", "Aerith Dress 1 Light pink",
  ]);
});

test("current choices map to dress slots: Tifa Costume2 -> slot 1, Aerith rank C -> slot 0", () => {
  const save = makeSave({ flags: [TIFA_COSTUME_FLAGS[1], AERITH_RANK_FLAGS[0]] });
  assert.equal(selectedChoice(save, TIFA_COSTUME_FLAGS), 1);
  assert.equal(selectedChoice(save, AERITH_RANK_FLAGS), 0);
});

test("no choice made yet, or contradictory flags, means undecided", () => {
  assert.equal(selectedChoice(makeSave(), TIFA_COSTUME_FLAGS), null);
  assert.equal(selectedChoice(makeSave({ flags: TIFA_COSTUME_FLAGS.slice(0, 2) }), TIFA_COSTUME_FLAGS), null);
});

test("upcoming outcome compares the chosen slot with owned dresses", () => {
  assert.equal(upcomingOutcome([true, false, true], 1), "new");
  assert.equal(upcomingOutcome([true, false, true], 2), "owned");
  assert.equal(upcomingOutcome([true, false, true], null), "undecided");
});

test("Cloud's outcome is decided in-chapter; Tifa/Aerith follow their choice flags", () => {
  const save = makeSave({ flags: [seenDressFlag(TIFA, 2), TIFA_COSTUME_FLAGS[2], AERITH_RANK_FLAGS[1]] });
  assert.deepEqual(buildDressReport(save).characters.map((c) => c.upcoming), ["in-chapter", "owned", "new"]);
});

test("a save with all nine flags has nothing missing", () => {
  const all = Array.from({ length: 9 }, (_, index) => 150 + index);
  const report = buildDressReport(makeSave({ flags: all }));
  assert.equal(report.ownedTotal, 9);
  assert.deepEqual(missingDresses(report), []);
});

test("chapter: a Chapter Select replay is read from the chapter-started flag, not the area byte", () => {
  // A real Chapter 14 replay save had byte 8 (the Chapter 8/9/14 area) and flag 800 + 13.
  assert.equal(buildDressReport(makeSave({ chapter: 9, flags: [813] })).chapter, 14);
  assert.equal(buildDressReport(makeSave({ chapter: 9 })).chapter, 9);
  assert.equal(buildDressReport(makeSave({ chapter: 5 })).chapter, 5);
});
