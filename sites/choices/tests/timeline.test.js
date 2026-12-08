// The timeline layout shows the same report as the dropdowns: same spoiler
// rules, same marks; plus the Chapter 14 resolution guide in both layouts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChoiceReport, buildFullMap } from "../src/choice-report.js";
import { PROGRESS_FLAGS } from "../src/save-format.js";
import { installDocumentShim, renderedText } from "./dom-shim.js";
import { CH3_ALL_JOBS_CLEARED, makeSave, started, visitedUpTo } from "./save-fixtures.js";

installDocumentShim();
const { renderReport } = await import("../src/view.js");

const FILE = { name: "ff7remake000.sav", modifiedText: "today" };
const text = (report, layout) => renderedText(renderReport(report, FILE, { layout }));
const marks = (t) => t.split("(your answer)").length - 1;
const NEVER = [/\bsix\b/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i];

const EARLY = makeSave([...visitedUpTo(4), started(4), 7002, 7003, 7004, 7005, 7021, 7022, ...CH3_ALL_JOBS_CLEARED, 7063]);
const CLEARED = makeSave([PROGRESS_FLAGS.gameCleared, ...CH3_ALL_JOBS_CLEARED, 7063, 5826, 6878, 6244, 6246, 7557]);

test("timeline shows the same chapters, entries and marks as the dropdowns", () => {
  for (const save of [EARLY, CLEARED]) {
    const report = buildChoiceReport(save);
    const dropdowns = text(report, "dropdowns");
    const timeline = text(report, "timeline");
    assert.equal(marks(timeline), marks(dropdowns));
    assert.equal(timeline.split("(yes)").length, dropdowns.split("(yes)").length);
    for (const chapter of report.chapters) assert.match(timeline, new RegExp(`Chapter ${chapter.number}(?!\\d)`));
    assert.match(timeline, /On the Prowl/);
  }
});

test("timeline keeps the spoiler rules: an early save shows only Chapter 3, no hints", () => {
  const timeline = text(buildChoiceReport(EARLY), "timeline");
  assert.doesNotMatch(timeline, /Chapter (8|9|14)(?!\d)/);
  assert.doesNotMatch(timeline, /How to see each version/);
  NEVER.forEach((pattern) => assert.doesNotMatch(timeline, pattern));
});

test("the Chapter 14 resolution guide appears with the night-visit choice, in both layouts", () => {
  for (const layout of ["dropdowns", "timeline"]) {
    const t = text(buildChoiceReport(CLEARED), layout);
    assert.match(t, /How to see each version \(guide, spoilers\)/);
    assert.match(t, /check on Tifa first in the Chapter 10 sewers/);
    assert.match(t, /From guides: GameSpot, RPG Site, Inverse, GameRant\./);
    NEVER.forEach((pattern) => assert.doesNotMatch(t, pattern));
  }
});

test("timeline full map without a save: everything listed, nothing marked", () => {
  const t = renderedText(renderReport(buildFullMap(), null, { layout: "timeline" }));
  assert.equal(marks(t), 0);
  assert.match(t, /Chapter 14/);
  assert.match(t, /Not reached/);
});
