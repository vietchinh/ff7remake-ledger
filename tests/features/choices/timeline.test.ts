// The timeline layout shows the same report as the dropdowns: same spoiler
// rules, same marks; plus the Chapter 14 visitor rule in both layouts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFullMap, type ChoiceReport } from "../../../src/features/choices/report.ts";
import { PROGRESS_FLAGS } from "../../../src/core/save-format.ts";
import { installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { CH3_ALL_JOBS_CLEARED, makeSave, started, visitedUpTo, reportFor } from "./save-fixtures.ts";

import type { Layout } from "../../../src/features/choices/view.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/choices/view.ts");

const text = (report: ChoiceReport, layout: Layout): string => renderedText(renderReport(report, { layout }));
const marks = (t: string): number => t.split("(your answer)").length - 1;
const LAYOUTS: readonly Layout[] = ["dropdowns", "timeline"];
const NEVER = [/\bsix\b/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i];

const EARLY = makeSave([...visitedUpTo(4), started(4), 7002, 7003, 7004, 7005, 7021, 7022, ...CH3_ALL_JOBS_CLEARED, 7063]);
const CLEARED = makeSave([PROGRESS_FLAGS.gameCleared, started(14), ...CH3_ALL_JOBS_CLEARED, 7063, 5826, 6878, 6244, 6246, 7557]);

test("timeline shows the same chapters, entries and marks as the dropdowns", () => {
  for (const save of [EARLY, CLEARED]) {
    const report = reportFor(save);
    const dropdowns = text(report, "dropdowns");
    const timeline = text(report, "timeline");
    assert.equal(marks(timeline), marks(dropdowns));
    assert.equal(timeline.split("(yes)").length, dropdowns.split("(yes)").length);
    for (const chapter of report.chapters) assert.match(timeline, new RegExp(String.raw`Chapter ${chapter.number}(?!\d)`));
    assert.match(timeline, /On the Prowl/);
  }
});

test("timeline keeps the spoiler rules: an early save shows only Chapter 3, no hints", () => {
  const timeline = text(reportFor(EARLY), "timeline");
  assert.doesNotMatch(timeline, /Chapter (8|9|14)(?!\d)/);
  assert.doesNotMatch(timeline, /How to see each version/);
  for (const pattern of NEVER) assert.doesNotMatch(timeline, pattern);
});

test("the Chapter 14 rule and the save's counts appear with the night-visit choice, in both layouts", () => {
  for (const layout of LAYOUTS) {
    const t = text(reportFor(CLEARED), layout);
    assert.match(t, /How the game decides/);
    assert.match(t, /If you play Chapter 14 now: Tifa \(Tifa's odd jobs cleared in Chapter 3: 6 · Aerith's odd jobs cleared in Chapter 8: 0 · checked on first in Chapter 10: nobody yet\)/);
    assert.match(t, /Plan a different visitor/);
    assert.match(t, /Anything else → Tifa \(applies to your save\)/);
    assert.equal(t.split("(applies to your save)").length - 1, 1);
    for (const pattern of NEVER) assert.doesNotMatch(t, pattern);
  }
});

test("timeline full map without a save: everything listed, nothing marked", () => {
  const t = renderedText(renderReport(buildFullMap(), { layout: "timeline" }));
  assert.equal(marks(t), 0);
  assert.match(t, /Chapter 14/);
  assert.match(t, /Not reached/);
});

test("after replays: now, the route record, the planner and the replay notes, in plain words", () => {
  // The route record still says Aerith; Chapter 8 was replayed with 2 jobs, Chapter 10 being played again.
  const save = makeSave([PROGRESS_FLAGS.gameCleared, ...visitedUpTo(10), started(10), ...CH3_ALL_JOBS_CLEARED, 7203, 7208, 5926, 6241, 6246]);
  for (const layout of LAYOUTS) {
    // Replaying Chapter 10 caps the chapters; "missed" still shows the planner (cleared game).
    const t = text(reportFor(save, "missed"), layout);
    assert.match(t, /If you play Chapter 14 now: Tifa/);
    assert.match(t, /The game's own route record still says Aerith\. It's refreshed as you play on/);
    assert.match(t, /Barret: Replay Chapter 3 and clear at most 2 of Tifa's odd jobs, then play Chapter 14\./);
    assert.match(t, /Aerith: Replay Chapter 3 and clear at most 2 of Tifa's odd jobs, then replay Chapter 8 and clear at least 3 of Aerith's odd jobs, then play Chapter 14\. Or replay Chapter 8 and clear every one of Aerith's odd jobs, then replay Chapter 10 and check on Aerith first in the sewers, then play Chapter 14\./);
    assert.match(t, /Each chapter shows the last time you played it, so chapters can come from different playthroughs\./);
    assert.match(t, /You're playing Chapter 10\. Starting a chapter again resets parts of its record/);
    for (const pattern of NEVER) assert.doesNotMatch(t, pattern);
  }
});

test("the route record agreeing with the rule is shown as a check", () => {
  const save = makeSave([PROGRESS_FLAGS.gameCleared, ...visitedUpTo(10), started(10), 7019, 7203, 7208, 5926, 6242, 6244]);
  const t = text(reportFor(save, "missed"), "dropdowns");
  assert.match(t, /If you play Chapter 14 now: Barret/);
  assert.match(t, /The game's own route record agrees: Barret\./);
});
