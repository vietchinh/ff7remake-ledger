// The opt-in spoiler switch ("Show chapters ahead of you too"): everything catalogued appears, the
// save's answers stay marked, and nothing unreached is ever marked.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChoiceReport, buildFullMap } from "../../../src/features/choices/report.ts";
import { CHAPTERS } from "../../../src/features/choices/catalogue.ts";
import { installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { allEntries, asChoice, CH3_ALL_JOBS_CLEARED, makeSave, started, visitedUpTo } from "./save-fixtures.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/choices/view.ts");

const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : (a > b ? 1 : 0));
const sortedIds = (entries: readonly { readonly id: string }[]): string[] => entries.map((entry) => entry.id).toSorted(byCodeUnit);
const catalogueIds = sortedIds(CHAPTERS.flatMap((chapter) => chapter.entries));

// Early Chapter 4: Chapter 3 done with Tifa's scene answered "sporty", two jobs finished.
const EARLY = makeSave([...visitedUpTo(4), started(4), 7002, 7003, 7004, 7005, ...CH3_ALL_JOBS_CLEARED, 7063]);

test("off by default: the spoiler-safe report is unchanged", () => {
  assert.deepEqual(buildChoiceReport(EARLY), buildChoiceReport(EARLY, { showAll: false }));
  assert.deepEqual(buildChoiceReport(EARLY).chapters.map((c) => c.number), [3]);
});

test("on: every catalogued chapter and entry appears", () => {
  const report = buildChoiceReport(EARLY, { showAll: true });
  assert.deepEqual(report.chapters.map((c) => c.number), CHAPTERS.map((c) => c.number));
  assert.deepEqual(sortedIds(allEntries(report)), catalogueIds);
});

test("on: the save's answers stay marked, unreached entries are flagged and unmarked", () => {
  const entries = allEntries(buildChoiceReport(EARLY, { showAll: true }));
  const tifa = asChoice(entries.find((entry) => entry.id === "ch3-tifa-outfit"));
  assert.equal(tifa.reached, true);
  assert.deepEqual(tifa.answers.map((a) => a.chosen), [false, true, false]);
  const unreached = entries.filter((entry) => !entry.reached);
  assert.ok(unreached.length > 0);
  for (const entry of unreached) {
    if (entry.kind === "choice") assert.ok(entry.answers.every((a) => !a.chosen), entry.id);
    else assert.equal(entry.status, "notReached", entry.id);
  }
  assert.equal(entries.find((entry) => entry.id === "ch8-aerith-rank")?.reached, false);
});

test("on: flags set in an unreached chapter are not shown as answers", () => {
  // Rank A flag set but Chapter 8 not reached: still not reached, nothing marked.
  const entries = allEntries(buildChoiceReport(makeSave([...visitedUpTo(3), started(3), 5826]), { showAll: true }));
  const aerith = asChoice(entries.find((entry) => entry.id === "ch8-aerith-rank"));
  assert.equal(aerith.reached, false);
  assert.ok(aerith.answers.every((a) => !a.chosen));
});

test("full map without a save: everything listed, nothing marked", () => {
  const report = buildFullMap();
  assert.equal(report.fromSave, false);
  assert.deepEqual(sortedIds(allEntries(report)), catalogueIds);
  assert.ok(allEntries(report).every((entry) => !entry.reached));
  const text = renderedText(renderReport(report));
  assert.match(text, /Load a save to mark your answers/);
  assert.doesNotMatch(text, /\(your answer\)|\(yes\)/);
  assert.match(text, /Not reached/);
});

test("rendered with a save: unreached chapters carry a Not reached badge, one answer marked", () => {
  const text = renderedText(renderReport(buildChoiceReport(EARLY, { showAll: true })));
  assert.match(text, /Showing every choice/);
  assert.match(text, /Chapter 8[\s\S]*Not reached/);
  assert.equal(text.split("(your answer)").length - 1, 1);
});

test("rendered ahead of Chapter 14: counts are labelled 'so far'", () => {
  const text = renderedText(renderReport(buildChoiceReport(EARLY, { showAll: true })));
  assert.match(text, /Your save so far: Tifa \(Tifa's odd jobs cleared in Chapter 3: 6/);
  assert.doesNotMatch(text, /Plan a different visitor|If you play Chapter 14 now/);
});
