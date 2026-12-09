// The shared save reader every feature goes through.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROGRESS_FLAGS, SAVE_LAYOUT } from "../../src/core/save-format.ts";
import {
  chapterLabel, currentChapter, isGameCleared, isStoryFlagSet, readErrorMessage, requireSlotSave, SaveFormatError,
  startedChapter, storyFlags,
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

test("story flag n is bit n%8 of byte 0x42780 + n/8, on a view with any byteOffset", () => {
  const save = makeSlotSave({ flags: [150, 7063] });
  const backing = new Uint8Array(save.length + 3);
  backing.set(save, 3);
  const view = requireSlotSave(backing.subarray(3));
  assert.equal(save[0x42780 + 18], 0b0100_0000);
  assert.ok(isStoryFlagSet(view, 150) && isStoryFlagSet(view, 7063));
  assert.ok(!isStoryFlagSet(view, 151));
  assert.ok(storyFlags(view)(7063));
});

test("chapter: a Chapter Select replay is read from the chapter-started flag, not the area byte", () => {
  // A real Chapter 14 replay save had byte 8 (the Chapter 8/9/14 area) and flag 800 + 13.
  assert.equal(currentChapter(slot([813], 8)), 14);
  assert.equal(currentChapter(slot([], 8)), 9);
  assert.equal(currentChapter(slot([], 4)), 5);
  assert.equal(startedChapter(storyFlags(slot([813], 8))), 14);
  assert.equal(startedChapter(storyFlags(slot([], 8))), null);
});

test("chapter label: main-game chapters, INTERmission, or none", () => {
  assert.equal(chapterLabel(slot([], 17)), "Chapter 18");
  assert.equal(chapterLabel(slot([], 18)), null);
  assert.equal(chapterLabel(slot([], 21)), "INTERmission");
  assert.equal(chapterLabel(slot([813], 21)), "Chapter 14");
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
