// The Outfits tab under each spoiler scope: nothing about dresses before
// Chapter 9, where they are first seen; "seen" shows only characters who own a
// dress, with only their owned dresses; "missed" adds the rest, marked; "all"
// shows everything. The "N of 9" count is the game's, shown only with all
// three characters.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_NUMBERS, PROGRESS_FLAGS, type ChapterNumber } from "../../../src/core/save-format.ts";
import { requireSlotSave, seenDressFlag, type SlotSave } from "../../../src/core/save.ts";
import { SPOILER_SCOPES, type SpoilerScope } from "../../../src/core/spoiler-gate.ts";
import { TIFA_COSTUME_FLAGS } from "../../../src/features/dresses/catalogue.ts";
import { buildDressReport, type DressReport } from "../../../src/features/dresses/report.ts";
import { buildPlayLogReport } from "../../../src/features/playlog/report.ts";
import { installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { gateFor } from "../../fixtures/gates.ts";
import { makeSlotSave } from "../../fixtures/slot-save.ts";

installDocumentShim();
const { renderEmptyState, renderReport } = await import("../../../src/features/dresses/view.ts");
const playLogView = await import("../../../src/features/playlog/view.ts");

const CLOUD = 0, TIFA = 1, AERITH = 2;
const ALL_NINE = Array.from({ length: 9 }, (_, index) => 150 + index);
// One of Tifa's and one of Cloud's dresses owned.
const TWO = [seenDressFlag(TIFA, 2), seenDressFlag(CLOUD, 0)];
const ONE_EACH = [seenDressFlag(CLOUD, 0), seenDressFlag(TIFA, 0), seenDressFlag(AERITH, 0)];

const makeSave = (chapter: ChapterNumber, flags: readonly number[], cleared = false): SlotSave =>
  requireSlotSave(makeSlotSave({ flags: [PROGRESS_FLAGS.chapterStartedFirst + chapter - 1, ...(cleared ? [PROGRESS_FLAGS.gameCleared] : []), ...flags], areaByte: chapter - 1 }));
const reportFor = (save: SlotSave, scope: SpoilerScope): DressReport => buildDressReport(save, gateFor(save, scope));
const names = (report: DressReport): string[] => report.characters.map((character) => character.name);
const shown = (report: DressReport): Record<string, number[]> => Object.fromEntries(report.characters.map((c) => [c.name, [...c.shownSlots]]));
const textOf = (save: SlotSave, scope: SpoilerScope): string => renderedText(renderReport(reportFor(save, scope)));
const playLogText = (save: SlotSave, scope: SpoilerScope): string => renderedText(playLogView.renderReport(buildPlayLogReport(save, gateFor(save, scope))));

const EARLY_CASES = CHAPTER_NUMBERS.filter((n) => n < 9).flatMap((chapter) =>
  [false, true].flatMap((cleared) => (["seen", "missed"] as const).map((scope) => ({ chapter, cleared, scope }))));

test("before Chapter 9 nothing about dresses shows under seen or missed, on either tab", () => {
  for (const { chapter, cleared, scope } of EARLY_CASES) {
    const save = makeSave(chapter, [...ALL_NINE, ...TIFA_COSTUME_FLAGS], cleared);
    assert.deepEqual(names(reportFor(save, scope)), [], `${scope} ${String(chapter)}`);
    assert.doesNotMatch(playLogText(save, scope), /Dress|See the Outfits tab|Leopard|kimono/i, `${scope} ${String(chapter)}`);
  }
});

test("from Chapter 9: missed shows every character; seen only those who own a dress; all shows all", () => {
  assert.deepEqual(names(reportFor(makeSave(9, []), "seen")), []);
  assert.doesNotMatch(playLogText(makeSave(9, []), "seen"), /Dresses Obtained/);
  assert.deepEqual(names(reportFor(makeSave(9, []), "missed")), ["Cloud", "Tifa", "Aerith"]);
  assert.equal(playLogText(makeSave(9, []), "missed").match(/Dresses Obtained/g)?.length, 3);
  assert.deepEqual(names(reportFor(makeSave(9, TWO), "seen")), ["Cloud", "Tifa"]);
  assert.deepEqual(names(reportFor(makeSave(2, TWO), "all")), ["Cloud", "Tifa", "Aerith"]);
});

test("seen lists owned dresses only; missed adds the unowned ones; all lists all", () => {
  const mid = makeSave(9, TWO);
  assert.deepEqual(shown(reportFor(mid, "seen")), { Cloud: [0], Tifa: [2] });
  assert.deepEqual(shown(reportFor(mid, "missed")), { Cloud: [0, 1, 2], Tifa: [0, 1, 2], Aerith: [0, 1, 2] });
  assert.match(textOf(mid, "missed"), /Aerith[\s\S]*Dress 1 · Light pink/);
  assert.deepEqual(shown(reportFor(makeSave(3, TWO, true), "all")), { Cloud: [0, 1, 2], Tifa: [0, 1, 2], Aerith: [0, 1, 2] });
  assert.deepEqual(shown(reportFor(makeSave(14, TWO, true), "seen")), { Cloud: [0], Tifa: [2] });
});

test("seen names nothing undecided or missing: no 'decided by' line, no 'Not chosen yet', no unowned dress in 'This run'", () => {
  // Tifa's answer is set but she owns no dress: no card for her at all.
  const undecided = makeSave(9, [seenDressFlag(CLOUD, 0), TIFA_COSTUME_FLAGS[1]]);
  assert.doesNotMatch(textOf(undecided, "seen"), /This run:|Leopard|New dress|Tifa/);
  // Tifa owns her first dress; her answer leads to the (unowned) Leopard cheongsam.
  const save = makeSave(9, [seenDressFlag(TIFA, 0), seenDressFlag(CLOUD, 0), TIFA_COSTUME_FLAGS[1]]);
  assert.doesNotMatch(textOf(save, "seen"), /This run:|Leopard|New dress|Not chosen yet|bedroom answer|side quests|Sam's or Madam M's/);
  assert.match(textOf(save, "missed"), /This run: Dress 2 · Leopard cheongsam[\s\S]*New dress/);
  // A run that leads to a dress already owned may say so.
  const owned = makeSave(9, [seenDressFlag(TIFA, 1), TIFA_COSTUME_FLAGS[1]]);
  assert.match(textOf(owned, "seen"), /This run: Dress 2 · Leopard cheongsam[\s\S]*Already owned/);
});

test("the 'N of 9' heading shows only with all three cards; the cards keep x/3", () => {
  const cloudOnly = makeSave(9, [seenDressFlag(CLOUD, 0)]);
  assert.doesNotMatch(textOf(cloudOnly, "seen"), /of 9/);
  assert.match(textOf(cloudOnly, "seen"), /1\/3/);
  for (const scope of SPOILER_SCOPES) assert.match(textOf(makeSave(9, ONE_EACH), scope), /3 of 9 dresses collected/, scope);
  assert.match(textOf(cloudOnly, "missed"), /1 of 9 dresses collected/);
});

test("all nine owned: the done line names no place; the tip needs a cleared game and never shows under seen", () => {
  assert.match(textOf(makeSave(9, ALL_NINE), "seen"), /^All nine dresses obtained\.$/m);
  assert.doesNotMatch(textOf(makeSave(9, ALL_NINE), "seen"), /Wall Market|left/);
  assert.doesNotMatch(textOf(makeSave(9, TWO), "missed"), /Tip:|Chapter Select/);
  assert.match(textOf(makeSave(9, TWO, true), "missed"), /Tip: set Chapter 3 and Chapter 8 first/);
  assert.doesNotMatch(textOf(makeSave(9, ONE_EACH, true), "seen"), /Tip:/);
  assert.match(textOf(makeSave(3, TWO), "all"), /Tip:/);
});

test("before a save: a neutral line that names nothing", () => {
  const text = renderedText(renderEmptyState());
  assert.equal(text, "Load a save to fill this tab.");
  assert.doesNotMatch(text, /dress|Wall Market|nine|9|still need/i);
});
