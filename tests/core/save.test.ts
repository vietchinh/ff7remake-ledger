// The shared save reader every feature goes through.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROGRESS_FLAGS, SAVE_LAYOUT } from "../../src/core/save-format.ts";
import {
  chapterLabel, currentChapter, isGameCleared, readErrorMessage, requireSlotSave, SaveFormatError,
  seenDressFlag, startedChapter, storyFlags,
} from "../../src/core/save.ts";
import { makeSlotSave } from "../fixtures/slot-save.ts";

const slot = (flags: readonly number[] = [], areaByte = 0) => requireSlotSave(makeSlotSave({ flags, areaByte }));

test("a slot save is the right size, has RESD at 0x10 and format version 7 at 0x20", () => {
  assert.doesNotThrow(() => slot());
  assert.throws(() => requireSlotSave(new Uint8Array(0)), SaveFormatError);
  assert.throws(() => requireSlotSave(new Uint8Array(1056)), SaveFormatError);
  const wrongMagic = makeSlotSave();
  wrongMagic[SAVE_LAYOUT.magicOffset] = 0;
  assert.throws(() => requireSlotSave(wrongMagic), /isn't an FF7 Remake Intergrade PC slot save/);
  const wrongVersion = makeSlotSave();
  new DataView(wrongVersion.buffer).setUint32(SAVE_LAYOUT.versionOffset, 6, true);
  assert.throws(() => requireSlotSave(wrongVersion), /format version 6, but only version 7/);
});

test("only format version 7 is read, like the game's flag reader", () => {
  [0, 6, 8, 0x107].forEach((version) => {
    const save = makeSlotSave();
    new DataView(save.buffer).setUint32(SAVE_LAYOUT.versionOffset, version, true);
    assert.throws(() => requireSlotSave(save), (error) =>
      error instanceof SaveFormatError && error.message.includes(`version ${String(version)}`) && error.message.includes("version 7"));
  });
});

test("story flag n is bit n%8 of byte 0x42780 + n/8, on a view with any byteOffset", () => {
  const save = makeSlotSave({ flags: [150, 7063] });
  const backing = new Uint8Array(save.length + 3);
  backing.set(save, 3);
  const view = requireSlotSave(backing.subarray(3));
  assert.equal(save[0x42780 + 18], 0b0100_0000);
  const isSet = storyFlags(view);
  assert.ok(isSet(150) && isSet(7063));
  assert.ok(!isSet(151));
});

test("chapter: a Chapter Select replay is read from the chapter-started flag, not the area byte", () => {
  // A real Chapter 14 replay save had byte 8 (the Chapter 8/9/14 area) and flag 800 + 13.
  assert.equal(currentChapter(slot([813], 8)), 14);
  assert.equal(currentChapter(slot([], 8)), 9);
  assert.equal(currentChapter(slot([], 4)), 5);
  assert.equal(startedChapter(storyFlags(slot([813], 8))), 14);
  assert.equal(startedChapter(storyFlags(slot([], 8))), null);
  assert.equal(chapterLabel(slot([800], 8)), "Chapter 1");
});

test("chapter label: main-game chapters, INTERmission, or none", () => {
  assert.equal(chapterLabel(slot([], 0)), "Chapter 1");
  assert.equal(chapterLabel(slot([], 17)), "Chapter 18");
  assert.equal(chapterLabel(slot([], 18)), null);
  assert.equal(chapterLabel(slot([], 21)), "INTERmission");
  assert.equal(chapterLabel(slot([813], 21)), "Chapter 14");
});

test("dress flags interleave characters across slots (bits 150..158)", () => {
  const CLOUD = 0, TIFA = 1, AERITH = 2;
  assert.equal(seenDressFlag(CLOUD, 0), 150);
  assert.equal(seenDressFlag(TIFA, 1), 154);
  assert.equal(seenDressFlag(AERITH, 2), 158);
});

test("the game-cleared flag is 1010", () => {
  assert.ok(isGameCleared(storyFlags(slot([PROGRESS_FLAGS.gameCleared]))));
  assert.ok(!isGameCleared(storyFlags(slot())));
});

test("error messages: save-format problems as written, anything else prefixed", () => {
  assert.equal(readErrorMessage(new SaveFormatError("Not a save.")), "Not a save.");
  assert.equal(readErrorMessage(new Error("boom")), "Couldn't read that file: boom");
  assert.equal(readErrorMessage("odd"), "Couldn't read that file: odd");
});
