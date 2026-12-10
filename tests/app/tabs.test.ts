// The page shell's tabs: routing, which tabs the nav offers, empty states, the
// cross-tab links, the notice for saves with no chapter, and the one spoiler
// scope, turned into a gate once per render for every tab.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PROGRESS_FLAGS } from "../../src/core/save-format.ts";
import { requireSlotSave, seenDressFlag, type SlotSave } from "../../src/core/save.ts";
import { SPOILER_SCOPES } from "../../src/core/spoiler-gate.ts";
import { buildChoiceReport, buildFullMap } from "../../src/features/choices/report.ts";
import { gateFor } from "../fixtures/gates.ts";
import { attributeValues, installDocumentShim, renderedText } from "../fixtures/dom-shim.ts";
import { makeSlotSave } from "../fixtures/slot-save.ts";

installDocumentShim();
const { renderTab, saveSummary, shownTabs, tabFromHash, tabLink } = await import("../../src/app/tabs.ts");
const choicesView = await import("../../src/features/choices/view.ts");

// Early Chapter 4: Chapter 3 done with every odd job cleared and Tifa's answer, three outfit flags.
const SAVE = requireSlotSave(makeSlotSave({ areaByte: 3, flags: [850, 851, 852, 853, 803, 7019, 7020, 7021, 7022, 7023, 7024, 7063, 150, 151, 152] }));
const NEVER = [/\bsix\b/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i];
const TABS = ["playlog", "choices", "outfits"] as const;
const SETTINGS = SPOILER_SCOPES.flatMap((spoilerScope) => (["mosaic", "timeline"] as const).map((layout) => ({ spoilerScope, layout })));

test("hash routes: #/playlog, #/choices, #/outfits; anything else, or a tab the nav doesn't offer, is the Play Log", () => {
  assert.deepEqual(TABS.map((tab) => tabFromHash(`#/${tab}`)), ["playlog", "choices", "outfits"]);
  assert.deepEqual(["", "#", "#/", "#/nope", "#choices"].map((hash) => tabFromHash(hash)), Array.from({ length: 5 }, () => "playlog"));
  assert.equal(tabFromHash("#/outfits", shownTabs(null, "seen")), "playlog");
  assert.equal(tabFromHash("#/outfits", shownTabs(null, "all")), "outfits");
});

const chapterSave = (chapter: number, flags: readonly number[] = []): SlotSave =>
  requireSlotSave(makeSlotSave({ areaByte: chapter - 1, flags: [PROGRESS_FLAGS.chapterStartedFirst + chapter - 1, ...flags] }));

test("the Outfits tab: under all always; under seen and missed only with a save from Chapter 9, and under seen once a dress is owned", () => {
  for (const scope of ["seen", "missed"] as const) assert.deepEqual(shownTabs(null, scope), ["playlog", "choices"], scope);
  assert.deepEqual(shownTabs(null, "all"), ["playlog", "choices", "outfits"]);
  assert.ok(!shownTabs(chapterSave(8), "missed").includes("outfits"));
  assert.ok(shownTabs(chapterSave(9), "missed").includes("outfits"));
  assert.ok(!shownTabs(chapterSave(9), "seen").includes("outfits"));
  assert.ok(shownTabs(chapterSave(9, [seenDressFlag(2, 0)]), "seen").includes("outfits"));
  assert.ok(!shownTabs(chapterSave(8, [seenDressFlag(2, 0)]), "seen").includes("outfits"));
  assert.ok(shownTabs(chapterSave(1), "all").includes("outfits"));
});

test("with no save under seen and missed, no 'Outfits' anywhere: nav, tab contents, labels, the page itself", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /outfit/i);
  for (const spoilerScope of ["seen", "missed"] as const) {
    const tabs = shownTabs(null, spoilerScope);
    const nodes = [...tabs.map((tab) => tabLink(tab)), ...tabs.flatMap((tab) => renderTab(tab, null, { spoilerScope, layout: "mosaic" }))];
    const attributes = ["href", "aria-label", "title", "data-tab"].flatMap((name) => attributeValues(nodes, name));
    assert.doesNotMatch([renderedText(nodes), ...attributes].join("\n"), /outfit/i, spoilerScope);
  }
});

test("before a save: every offered tab has content; Choices shows its full map only under Everything", () => {
  for (const settings of SETTINGS) {
    for (const tab of shownTabs(null, settings.spoilerScope)) assert.ok(renderedText(renderTab(tab, null, settings)).length > 0, tab);
  }
  for (const spoilerScope of ["seen", "missed"] as const) {
    const empty = renderedText(renderTab("choices", null, { spoilerScope, layout: "mosaic" }));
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

const hrefs = (spoilerScope: "seen" | "missed" | "all"): string[] => attributeValues(renderTab("playlog", SAVE, { spoilerScope, layout: "mosaic" }), "href");

test("the Play Log links its dress rows to #/outfits and its Chapter 14 row to #/choices, only where those show", () => {
  assert.deepEqual(hrefs("all"), ["#/outfits", "#/outfits", "#/outfits", "#/choices"]);
  // In Chapter 4 no dress row (Chapter 9) and no Chapter 14 row show.
  assert.deepEqual(hrefs("seen"), []);
  assert.deepEqual(hrefs("missed"), []);
  assert.ok(hrefs("all").every((href) => href === `#/${tabFromHash(href)}`));
});

test("a link to the Outfits tab appears only where the nav offers that tab", () => {
  const saves = [SAVE, chapterSave(9), chapterSave(9, [150]), chapterSave(14, [151, 7063])];
  for (const save of saves) {
    for (const spoilerScope of SPOILER_SCOPES) {
      const links = attributeValues(renderTab("playlog", save, { spoilerScope, layout: "mosaic" }), "href");
      if (links.includes("#/outfits")) assert.ok(shownTabs(save, spoilerScope).includes("outfits"), spoilerScope);
    }
  }
});

test("the outfits tab keeps the game's total under every scope where it shows all three cards; the summary line has file, time and chapter", () => {
  const ch9 = chapterSave(9, [150, 151, 152]);
  for (const spoilerScope of SPOILER_SCOPES) {
    assert.match(renderedText(renderTab("outfits", ch9, { spoilerScope, layout: "mosaic" })), /3 of 9 dresses collected/);
  }
  const summary = renderedText(saveSummary({ name: "ff7remake011.sav", modifiedText: "today" }, "Chapter 4"));
  assert.equal(summary, "ff7remake011.sav · saved today\nChapter 4");
  for (const pattern of NEVER) assert.doesNotMatch(summary, pattern);
});

// A save with no main-game chapter: area byte past the main game (INTERmission), or none readable.
const NO_CHAPTER_SAVES = { intermission: 21, "no chapter": 18 } as const;

test("a save with no chapter gets the same notice on every tab, under every scope, instead of the tab", () => {
  for (const [name, areaByte] of Object.entries(NO_CHAPTER_SAVES)) {
    const save = requireSlotSave(makeSlotSave({ areaByte, flags: [PROGRESS_FLAGS.gameCleared, 6244, 6243, 7019, 7020, 7021] }));
    for (const settings of SETTINGS) {
      const tabs = shownTabs(save, settings.spoilerScope);
      assert.deepEqual(tabs, settings.spoilerScope === "all" ? TABS : ["playlog", "choices"], `${name} ${settings.spoilerScope}`);
      for (const tab of tabs) {
        const text = renderedText(renderTab(tab, save, settings));
        assert.match(text, /^INTERmission saves aren't supported yet\./, `${name} ${tab}`);
        assert.doesNotMatch(text, /Chapter \d|sleepless night|Plan a different visitor|Tifa|Dress/, `${name} ${tab}`);
      }
    }
  }
});
