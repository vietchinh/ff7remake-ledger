// The Outfits tab under each spoiler scope: a character shows only once the
// chapter that decides their dress (Tifa 3, Aerith 8, Cloud 9) is within the
// cap; "seen" lists their owned dresses, "missed" adds the rest, marked; "all"
// shows everything. The "N of 9" count stays the game's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_NUMBERS, PROGRESS_FLAGS, type ChapterNumber } from "../../../src/core/save-format.ts";
import { requireSlotSave, seenDressFlag, type SlotSave } from "../../../src/core/save.ts";
import { SPOILER_SCOPES, type SpoilerScope } from "../../../src/core/spoiler-gate.ts";
import { buildDressReport, type DressReport } from "../../../src/features/dresses/report.ts";
import { installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { gateFor } from "../../fixtures/gates.ts";
import { makeSlotSave } from "../../fixtures/slot-save.ts";

installDocumentShim();
const { renderEmptyState, renderReport } = await import("../../../src/features/dresses/view.ts");

const CLOUD = 0, TIFA = 1;
const ALL_NINE = Array.from({ length: 9 }, (_, index) => 150 + index);
// One of Tifa's and one of Cloud's dresses owned.
const TWO = [seenDressFlag(TIFA, 2), seenDressFlag(CLOUD, 0)];

const makeSave = (chapter: ChapterNumber, flags: readonly number[], cleared = false): SlotSave =>
  requireSlotSave(makeSlotSave({ flags: [PROGRESS_FLAGS.chapterStartedFirst + chapter - 1, ...(cleared ? [PROGRESS_FLAGS.gameCleared] : []), ...flags], areaByte: chapter - 1 }));
const reportFor = (save: SlotSave, scope: SpoilerScope): DressReport => buildDressReport(save, gateFor(save, scope));
const names = (report: DressReport): string[] => report.characters.map((character) => character.name);
const shown = (report: DressReport): Record<string, number[]> => Object.fromEntries(report.characters.map((c) => [c.name, [...c.shownSlots]]));
const textOf = (save: SlotSave, scope: SpoilerScope): string => renderedText(renderReport(reportFor(save, scope)));

// Characters in the catalogue's order, with the chapter they show from.
const FROM = [["Cloud", 9], ["Tifa", 3], ["Aerith", 8]] as const;
const expected = (chapter: number): string[] => FROM.filter(([, from]) => from <= chapter).map(([name]) => name);

test("characters show from the chapter that decides their dress, under seen and missed", () => {
  for (const chapter of CHAPTER_NUMBERS) {
    for (const scope of ["seen", "missed"] as const) assert.deepEqual(names(reportFor(makeSave(chapter, TWO), scope)), expected(chapter), `${scope} ${String(chapter)}`);
    assert.deepEqual(names(reportFor(makeSave(chapter, TWO), "all")), ["Cloud", "Tifa", "Aerith"]);
  }
});

test("a hidden character is not named anywhere, and the count stays the game's", () => {
  // Early (Chapter 2) and a replay of Chapter 3 after the ending: Cloud and Aerith are hidden.
  for (const save of [makeSave(2, ALL_NINE), makeSave(3, ALL_NINE, true)]) {
    for (const scope of ["seen", "missed"] as const) {
      assert.doesNotMatch(textOf(save, scope), /Cloud|Aerith|Chapter (8|9)/);
    }
  }
  for (const scope of SPOILER_SCOPES) assert.match(textOf(makeSave(3, ALL_NINE, true), scope), /9 of 9 dresses collected/);
  for (const scope of SPOILER_SCOPES) assert.match(textOf(makeSave(8, TWO), scope), /2 of 9 dresses collected/);
});

test("a save before Chapter 3: a neutral line, not the no-save note (which names a later place)", () => {
  for (const chapter of [1, 2] as const) {
    assert.equal(textOf(makeSave(chapter, ALL_NINE), "seen"), "Nothing here yet.");
    assert.equal(textOf(makeSave(chapter, []), "missed"), "Nothing here yet.");
  }
  assert.match(renderedText(renderEmptyState()), /^Load a save to see which of the nine Wall Market dresses/);
});

test("seen lists owned dresses only; missed adds the unowned ones of shown characters; all lists all", () => {
  const mid = makeSave(9, TWO);
  assert.deepEqual(shown(reportFor(mid, "seen")), { Cloud: [0], Tifa: [2], Aerith: [] });
  assert.deepEqual(shown(reportFor(mid, "missed")), { Cloud: [0, 1, 2], Tifa: [0, 1, 2], Aerith: [0, 1, 2] });
  assert.match(textOf(mid, "seen"), /Aerith[\s\S]*None obtained yet\./);
  const replay = makeSave(3, TWO, true);
  assert.deepEqual(shown(reportFor(replay, "missed")), { Tifa: [0, 1, 2] });
  assert.deepEqual(shown(reportFor(replay, "all")), { Cloud: [0, 1, 2], Tifa: [0, 1, 2], Aerith: [0, 1, 2] });
  assert.deepEqual(shown(reportFor(makeSave(14, TWO, true), "seen")), { Cloud: [0], Tifa: [2], Aerith: [] });
});

test("the line under the count talks about every character, so it shows only when all three do", () => {
  assert.doesNotMatch(textOf(makeSave(8, TWO), "missed"), /Tip:|Nothing left/);
  assert.match(textOf(makeSave(9, TWO), "seen"), /Tip: set Chapter 3 and Chapter 8 first/);
  assert.match(textOf(makeSave(3, TWO), "all"), /Tip:/);
});
