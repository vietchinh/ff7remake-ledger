// The page shell's tabs: routing, empty states, the cross-tab links, and the
// one spoiler switch driving only the Choices tab, exactly as before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { requireSlotSave } from "../../src/core/save.ts";
import { buildChoiceReport, buildFullMap } from "../../src/features/choices/report.ts";
import { attributeValues, installDocumentShim, renderedText } from "../fixtures/dom-shim.ts";
import { makeSlotSave } from "../fixtures/slot-save.ts";

installDocumentShim();
const { renderTab, saveSummary, tabFromHash } = await import("../../src/app/tabs.ts");
const choicesView = await import("../../src/features/choices/view.ts");

// Early Chapter 4: Chapter 3 done with every odd job cleared and Tifa's answer, three outfit flags.
const SAVE = requireSlotSave(makeSlotSave({ areaByte: 3, flags: [850, 851, 852, 853, 803, 7019, 7020, 7021, 7022, 7023, 7024, 7063, 150, 151, 152] }));
const NEVER = [/\bsix\b/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i];
const TABS = ["playlog", "choices", "outfits"] as const;
const SETTINGS = [true, false].flatMap((showAll) => (["dropdowns", "timeline"] as const).map((layout) => ({ showAll, layout })));

test("hash routes: #/playlog, #/choices, #/outfits; anything else is the Play Log", () => {
  assert.deepEqual(TABS.map((tab) => tabFromHash(`#/${tab}`)), ["playlog", "choices", "outfits"]);
  assert.deepEqual(["", "#", "#/", "#/nope", "#choices"].map((hash) => tabFromHash(hash)), Array.from({ length: 5 }, () => "playlog"));
});

test("before a save: every tab has content; Choices shows its full map only with the switch on", () => {
  for (const tab of TABS) assert.ok(renderedText(renderTab(tab, null, { showAll: false, layout: "dropdowns" })).length > 0, tab);
  const off = renderedText(renderTab("choices", null, { showAll: false, layout: "dropdowns" }));
  for (const pattern of NEVER) assert.doesNotMatch(off, pattern);
  assert.doesNotMatch(off, /Chapter \d/);
  const switchedOn = SETTINGS.filter(({ showAll }) => showAll);
  for (const settings of switchedOn) {
    assert.equal(renderedText(renderTab("choices", null, settings)), renderedText(choicesView.renderReport(buildFullMap(), settings)));
  }
});

test("with a save, the Choices tab is the Choices view, unchanged, for both switch states and layouts", () => {
  for (const settings of SETTINGS) {
    assert.equal(renderedText(renderTab("choices", SAVE, settings)), renderedText(choicesView.renderReport(buildChoiceReport(SAVE, settings), settings)));
  }
});

test("the Play Log links its dress rows to #/outfits and its Chapter 14 row to #/choices", () => {
  const hrefs = attributeValues(renderTab("playlog", SAVE, { showAll: false, layout: "dropdowns" }), "href");
  assert.deepEqual(hrefs, ["#/outfits", "#/outfits", "#/outfits", "#/choices"]);
  assert.ok(hrefs.every((href) => href === `#/${tabFromHash(href)}`));
});

test("the outfits tab renders the save; the summary line has file, time and chapter", () => {
  assert.match(renderedText(renderTab("outfits", SAVE, { showAll: false, layout: "dropdowns" })), /3 of 9 dresses collected/);
  const summary = renderedText(saveSummary({ name: "ff7remake011.sav", modifiedText: "today" }, "Chapter 4"));
  assert.equal(summary, "ff7remake011.sav · saved today\nChapter 4");
  for (const pattern of NEVER) assert.doesNotMatch(summary, pattern);
});
