// The Choices tab under each spoiler scope: "seen" (the default) shows only
// seen entries of chapters up to the current one; "missed" adds the rest of
// those chapters, marked; "all" lists every chapter. The cap holds after the
// ending too, for the Chapter 14 night visit and its replay planner as well.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFullMap, type ChoiceReport } from "../../../src/features/choices/report.ts";
import { CHAPTERS } from "../../../src/features/choices/catalogue.ts";
import { PROGRESS_FLAGS } from "../../../src/core/save-format.ts";
import { installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { allEntries, asChoice, asTask, CH3_ALL_JOBS_CLEARED, findEntry, makeSave, reportFor, started, visitedUpTo } from "./save-fixtures.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/choices/view.ts");

const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : (a > b ? 1 : 0));
const sortedIds = (entries: readonly { readonly id: string }[]): string[] => entries.map((entry) => entry.id).toSorted(byCodeUnit);
const catalogueIds = sortedIds(CHAPTERS.flatMap((chapter) => chapter.entries));
const chapterNumbers = (report: ChoiceReport): number[] => report.chapters.map((chapter) => chapter.number);
const CLEARED = PROGRESS_FLAGS.gameCleared;

// Early Chapter 4: Chapter 3 done with Tifa's scene answered "sporty"; four jobs
// offered, two of them (7021, 7022) finished before the rest were cleared.
const EARLY = makeSave([...visitedUpTo(4), started(4), 7002, 7003, 7004, 7005, ...CH3_ALL_JOBS_CLEARED, 7063]);
// Chapter 3 in progress: four jobs offered, two finished (7021, 7022).
const CH3_OPEN_JOBS = makeSave([...visitedUpTo(3), started(3), 7002, 7003, 7004, 7005, 7021, 7022]);
// After the ending, replaying Chapter 3 with Chapter 14's night visit (Tifa) seen.
const REPLAY_CH3 = makeSave([CLEARED, started(3), ...CH3_ALL_JOBS_CLEARED, 7063, 5826, 6244, 7557]);
// After the ending, playing Chapter 14 again.
const CLEARED_CH14 = makeSave([CLEARED, started(14), ...CH3_ALL_JOBS_CLEARED, 7063, 5826, 6244, 7557]);

test("seen (default): the chapter cap is the current chapter, missed entries are absent", () => {
  assert.deepEqual(reportFor(EARLY), reportFor(EARLY, "seen"));
  assert.deepEqual(chapterNumbers(reportFor(EARLY)), [3]);
  assert.ok(allEntries(reportFor(EARLY)).every((entry) => entry.seen));
  assert.equal(reportFor(EARLY).extent, "seen");
});

test("odd jobs: only finished ones show under seen; offered but unfinished ones under missed", () => {
  const seen = sortedIds(allEntries(reportFor(CH3_OPEN_JOBS)));
  assert.deepEqual(seen, ["ch3-graveyard", "ch3-on-the-prowl"].toSorted(byCodeUnit));
  const missed = reportFor(CH3_OPEN_JOBS, "missed");
  const open = asTask(findEntry(missed, "ch3-lost-friends"));
  assert.deepEqual([open.status, open.seen], ["open", false]);
  assert.equal(asTask(findEntry(missed, "ch3-on-the-prowl")).status, "done");
  // Never offered, but in Chapter 3: listed as not reached.
  assert.equal(asTask(findEntry(missed, "ch3-rat-problem")).status, "notReached");
});

test("missed: the same chapter cap, plus everything missed in those chapters, unmarked", () => {
  const report = reportFor(EARLY, "missed");
  assert.equal(report.extent, "withMissed");
  assert.ok(chapterNumbers(report).every((n) => n <= 4));
  const ids = sortedIds(allEntries(report));
  const upToCh4 = sortedIds(CHAPTERS.filter((c) => c.number <= 4).flatMap((c) => c.entries));
  assert.deepEqual(ids, upToCh4);
  const unseen = allEntries(report).filter((entry) => !entry.seen);
  assert.ok(unseen.length > 0);
  for (const entry of unseen) {
    if (entry.kind === "choice") assert.ok(entry.answers.every((a) => !a.chosen), entry.id);
  }
  assert.deepEqual(asChoice(findEntry(report, "ch3-tifa-outfit")).answers.map((a) => a.chosen), [false, true, false]);
});

test("all: every catalogued chapter and entry; the save's answers stay marked", () => {
  const report = reportFor(EARLY, "all");
  assert.equal(report.extent, "everything");
  assert.deepEqual(chapterNumbers(report), CHAPTERS.map((c) => c.number));
  assert.deepEqual(sortedIds(allEntries(report)), catalogueIds);
  assert.equal(asChoice(findEntry(report, "ch3-tifa-outfit")).seen, true);
  assert.equal(findEntry(report, "ch8-aerith-rank")?.seen, false);
  // Chapters after the current one carry the "not reached" mark before the ending.
  assert.deepEqual(report.chapters.filter((c) => !c.seen).map((c) => c.number), chapterNumbers(report).filter((n) => n > 4));
});

test("replay after the ending (Chapter 3): seen and missed stop at Chapter 3", () => {
  assert.deepEqual(chapterNumbers(reportFor(REPLAY_CH3)), [3]);
  assert.equal(findEntry(reportFor(REPLAY_CH3), "ch14-night-visit"), undefined);
  assert.deepEqual(chapterNumbers(reportFor(REPLAY_CH3, "all")), CHAPTERS.map((c) => c.number));
  // A cleared game has played every chapter: nothing is marked "not reached" at chapter level.
  assert.ok(reportFor(REPLAY_CH3, "all").chapters.every((chapter) => chapter.seen));
});

test("no planner exception: cleared but replaying Chapter 3, seen and missed show nothing from Chapter 14", () => {
  for (const scope of ["seen", "missed"] as const) {
    const report = reportFor(REPLAY_CH3, scope);
    assert.ok(chapterNumbers(report).every((n) => n <= 3), scope);
    assert.equal(findEntry(report, "ch14-night-visit"), undefined, scope);
    assert.ok(allEntries(report).every((entry) => entry.explain === undefined), scope);
    const text = renderedText(renderReport(report));
    assert.doesNotMatch(text, /Chapter 14|In Search of Hope|night|Plan a different visitor|How the game decides/i, scope);
  }
  // Only "all" shows it then, with the planner.
  const visit = asChoice(findEntry(reportFor(REPLAY_CH3, "all"), "ch14-night-visit"));
  assert.equal(visit.explain?.chapterSelect, true);
  assert.equal(visit.explain.plans?.length, 3);
  // Nor before the ending: a first playthrough in Chapter 3 never names Chapter 14.
  assert.ok(chapterNumbers(reportFor(CH3_OPEN_JOBS, "missed")).every((n) => n <= 3));
});

test("cleared and playing Chapter 14: seen shows the night visit without its explainer; missed adds the planner", () => {
  const report = reportFor(CLEARED_CH14);
  assert.ok(chapterNumbers(report).includes(14));
  assert.ok(chapterNumbers(report).every((n) => n <= 14));
  assert.equal(asChoice(findEntry(report, "ch14-night-visit")).explain, undefined);
  assert.equal(asChoice(findEntry(reportFor(CLEARED_CH14, "missed"), "ch14-night-visit")).explain?.chapterSelect, true);
});

test("full map without a save: everything listed, nothing marked", () => {
  const report = buildFullMap();
  assert.equal(report.fromSave, false);
  assert.deepEqual(sortedIds(allEntries(report)), catalogueIds);
  assert.ok(allEntries(report).every((entry) => !entry.seen));
  const text = renderedText(renderReport(report));
  assert.match(text, /Load a save to mark your answers/);
  assert.doesNotMatch(text, /\(your answer\)|\(yes\)/);
  assert.match(text, /Not reached/);
});

test("rendered: each scope says what it lists; all marks chapters ahead, one answer marked", () => {
  assert.doesNotMatch(renderedText(renderReport(reportFor(EARLY))), /Showing every choice|Also showing/);
  assert.match(renderedText(renderReport(reportFor(EARLY, "missed"))), /Also showing what you haven't reached or finished in these chapters, marked\./);
  const text = renderedText(renderReport(reportFor(EARLY, "all")));
  assert.match(text, /Showing every choice/);
  assert.match(text, /Chapter 8[\s\S]*Not reached/);
  assert.equal(text.split("(your answer)").length - 1, 1);
});

test("rendered ahead of Chapter 14 under all: counts are labelled 'so far', no planner before the ending", () => {
  const text = renderedText(renderReport(reportFor(EARLY, "all")));
  assert.match(text, /Your save so far: Tifa \(Tifa's odd jobs cleared in Chapter 3: 6/);
  assert.doesNotMatch(text, /Plan a different visitor|If you play Chapter 14 now/);
});
