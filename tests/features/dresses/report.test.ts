// The Outfits report (features/dresses): owned dresses per character and what
// the current playthrough's choices will give.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SAVE_LAYOUT } from "../../../src/core/save-format.ts";
import { requireSlotSave, SaveFormatError, seenDressFlag, storyFlags, type SlotSave } from "../../../src/core/save.ts";
import { AERITH_RANK_FLAGS, TIFA_COSTUME_FLAGS } from "../../../src/features/dresses/catalogue.ts";
import { buildDressReport, selectedChoice, upcomingOutcome } from "../../../src/features/dresses/report.ts";
import { makeSlotSave } from "../../fixtures/slot-save.ts";

const CLOUD = 0, TIFA = 1, AERITH = 2;

const makeSave = (flags: readonly number[] = []): SlotSave => requireSlotSave(makeSlotSave({ flags, areaByte: 8 }));
const flagsOf = (bytes: Uint8Array) => storyFlags(requireSlotSave(bytes));

test("dress flags interleave characters across slots (stfSeeChangeCloth_00.._08 = bits 150..158)", () => {
  assert.equal(seenDressFlag(CLOUD, 0), 150);
  assert.equal(seenDressFlag(TIFA, 1), 154);
  assert.equal(seenDressFlag(AERITH, 2), 158);
});

test("rejects files that are not slot saves", () => {
  assert.throws(() => buildDressReport(requireSlotSave(new Uint8Array(1056))), SaveFormatError);
  const wrongMagic = makeSlotSave();
  wrongMagic[SAVE_LAYOUT.magicOffset] = 0;
  assert.throws(() => buildDressReport(requireSlotSave(wrongMagic)), SaveFormatError);
});

test("reports owned dresses per character (matches the user's 2/3 save)", () => {
  const save = makeSave([seenDressFlag(CLOUD, 1), seenDressFlag(CLOUD, 2), seenDressFlag(TIFA, 0), seenDressFlag(TIFA, 2),
    seenDressFlag(AERITH, 1), seenDressFlag(AERITH, 2)]);
  const report = buildDressReport(save);
  assert.equal(report.ownedTotal, 6);
  assert.deepEqual(report.characters.map((c) => c.owned), [
    [false, true, true], [true, false, true], [false, true, true],
  ]);
});

test("current choices map to dress slots: Tifa Costume2 -> slot 1, Aerith rank C -> slot 0", () => {
  const isSet = flagsOf(makeSave([TIFA_COSTUME_FLAGS[1], AERITH_RANK_FLAGS[0]]));
  assert.equal(selectedChoice(isSet, TIFA_COSTUME_FLAGS), 1);
  assert.equal(selectedChoice(isSet, AERITH_RANK_FLAGS), 0);
});

test("no choice made yet, or contradictory flags, means undecided", () => {
  assert.equal(selectedChoice(flagsOf(makeSave()), TIFA_COSTUME_FLAGS), null);
  assert.equal(selectedChoice(flagsOf(makeSave(TIFA_COSTUME_FLAGS.slice(0, 2))), TIFA_COSTUME_FLAGS), null);
});

test("upcoming outcome compares the chosen slot with owned dresses", () => {
  assert.equal(upcomingOutcome([true, false, true], 1), "new");
  assert.equal(upcomingOutcome([true, false, true], 2), "owned");
  assert.equal(upcomingOutcome([true, false, true], null), "undecided");
});

test("Cloud's outcome is decided in-chapter; Tifa/Aerith follow their choice flags", () => {
  const save = makeSave([seenDressFlag(TIFA, 2), TIFA_COSTUME_FLAGS[2], AERITH_RANK_FLAGS[1]]);
  assert.deepEqual(buildDressReport(save).characters.map((c) => c.upcoming), ["in-chapter", "owned", "new"]);
});

test("a save with all nine flags owns every dress", () => {
  const all = Array.from({ length: 9 }, (_, index) => 150 + index);
  const report = buildDressReport(makeSave(all));
  assert.equal(report.ownedTotal, 9);
  assert.ok(report.characters.every((c) => c.owned.every(Boolean)));
});

test("rejects slot saves whose format version isn't 7 (the shared reader; the dress tracker used to accept them)", () => {
  const save = makeSlotSave();
  new DataView(save.buffer).setUint32(SAVE_LAYOUT.versionOffset, 8, true);
  assert.throws(() => buildDressReport(requireSlotSave(save)), SaveFormatError);
});
