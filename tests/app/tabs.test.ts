// The page shell's tabs: routing, empty states, the cross-tab links, and the
// one spoiler scope, turned into a gate once per render for every tab.
import { test } from "node:test";
import assert from "node:assert/strict";
import { requireSlotSave } from "../../src/core/save.ts";
import { SPOILER_SCOPES } from "../../src/core/spoiler-gate.ts";
import { buildChoiceReport, buildFullMap } from "../../src/features/choices/report.ts";
import { gateFor } from "../fixtures/gates.ts";
import { attributeValues, installDocumentShim, renderedText } from "../fixtures/dom-shim.ts";
import { makeSlotSave } from "../fixtures/slot-save.ts";

installDocumentShim();
const { renderTab, saveSummary, tabFromHash } = await import("../../src/app/tabs.ts");
const choicesView = await import("../../src/features/choices/view.ts");

// Early Chapter 4: Chapter 3 done with every odd job cleared and Tifa's answer, three outfit flags.
const SAVE = requireSlotSave(makeSlotSave({ areaByte: 3, flags: [850, 851, 852, 853, 803, 7019, 7020, 7021, 7022, 7023, 7024, 7063, 150, 151, 152] }));
const NEVER = [/\bsix\b/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i];
const TABS = ["playlog", "choices", "outfits"] as const;
const SETTINGS = SPOILER_SCOPES.flatMap((spoilerScope) => (["dropdowns", "timeline"] as const).map((layout) => ({ spoilerScope, layout })));

test("hash routes: #/playlog, #/choices, #/outfits; anything else is the Play Log", () => {
  assert.deepEqual(TABS.map((tab) => tabFromHash(`#/${tab}`)), ["playlog", "choices", "outfits"]);
  assert.deepEqual(["", "#", "#/", "#/nope", "#choices"].map((hash) => tabFromHash(hash)), Array.from({ length: 5 }, () => "playlog"));
});

test("before a save: every tab has content; Choices shows its full map only under Everything", () => {
  for (const settings of SETTINGS) {
    for (const tab of TABS) assert.ok(renderedText(renderTab(tab, null, settings)).length > 0, tab);
  }
  for (const spoilerScope of ["seen", "missed"] as const) {
    const empty = renderedText(renderTab("choices", null, { spoilerScope, layout: "dropdowns" }));
    for (const pattern of NEVER) assert.doesNotMatch(empty, pattern);
    assert.doesNotMatch(empty, /Chapter \d/);
  }
  const everything = SETTINGS.filter(({ spoilerScope }) => spoilerScope === "all");
  for (const settings of everything) {
    assert.equal(renderedText(renderTab("choices", null, settings)), renderedText(choicesView.renderReport(buildFullMap(), settings)));
  }
});

test("with a save, the Choices tab is the Choices view under the gate for the save's current chapter, every scope and layout", () => {
  for (const settings of SETTINGS) {
    const report = buildChoiceReport(SAVE, gateFor(SAVE, settings.spoilerScope));
    assert.equal(renderedText(renderTab("choices", SAVE, settings)), renderedText(choicesView.renderReport(report, settings)));
  }
});

const hrefs = (spoilerScope: "seen" | "missed" | "all"): string[] => attributeValues(renderTab("playlog", SAVE, { spoilerScope, layout: "dropdowns" }), "href");

test("the Play Log links its dress rows to #/outfits and its Chapter 14 row to #/choices, only where those show", () => {
  assert.deepEqual(hrefs("all"), ["#/outfits", "#/outfits", "#/outfits", "#/choices"]);
  // In Chapter 4 only Tifa's dresses (Chapter 3) show; Cloud's, Aerith's and Chapter 14 don't.
  assert.deepEqual(hrefs("seen"), ["#/outfits"]);
  assert.deepEqual(hrefs("missed"), ["#/outfits"]);
  assert.ok(hrefs("all").every((href) => href === `#/${tabFromHash(href)}`));
});

test("the outfits tab keeps the game's total under every scope; the summary line has file, time and chapter", () => {
  for (const spoilerScope of SPOILER_SCOPES) {
    assert.match(renderedText(renderTab("outfits", SAVE, { spoilerScope, layout: "dropdowns" })), /3 of 9 dresses collected/);
  }
  const summary = renderedText(saveSummary({ name: "ff7remake011.sav", modifiedText: "today" }, "Chapter 4"));
  assert.equal(summary, "ff7remake011.sav · saved today\nChapter 4");
  for (const pattern of NEVER) assert.doesNotMatch(summary, pattern);
});
