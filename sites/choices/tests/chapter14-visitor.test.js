// The Chapter 14 visitor rule, as read from the game's data: one case per rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChoiceReport, buildFullMap, chapter14Visitor, storyFlagReader } from "../src/choice-report.js";
import { planAll, visitorOf } from "../src/chapter14-planner.js";
import { CHAPTER_14_VISITOR } from "../src/data/catalogue.js";
import { PROGRESS_FLAGS } from "../src/save-format.js";
import { makeSave, started, visitedUpTo } from "./save-fixtures.js";

const { tifaJobs, aerithJobs, checkedFirst } = CHAPTER_14_VISITOR;
const visitor = (flags) => chapter14Visitor(storyFlagReader(makeSave(flags)));
const jobs = (list, n) => list.slice(0, n);

test("both counts under 3 → Barret (even with a Chapter 10 pick)", () => {
  const v = visitor([...jobs(tifaJobs, 2), ...jobs(aerithJobs, 2), checkedFirst.tifa]);
  assert.deepEqual([v.tifa, v.aerith, v.rule, v.visitor], [2, 2, 0, "Barret"]);
  assert.equal(visitor([]).visitor, "Barret");
});

test("a tie is broken by who Cloud checked on first in Chapter 10", () => {
  assert.equal(visitor([...tifaJobs, ...aerithJobs, checkedFirst.aerith]).visitor, "Aerith");
  assert.equal(visitor([...tifaJobs, ...aerithJobs, checkedFirst.tifa]).visitor, "Tifa");
  assert.equal(visitor([...jobs(tifaJobs, 3), ...jobs(aerithJobs, 3), checkedFirst.aerith]).rule, 1);
});

test("otherwise the higher count wins; a tie with no pick goes to Tifa", () => {
  assert.equal(visitor([...jobs(tifaJobs, 3), ...jobs(aerithJobs, 4)]).visitor, "Aerith");
  assert.equal(visitor([...jobs(tifaJobs, 4), ...jobs(aerithJobs, 3), checkedFirst.aerith]).visitor, "Tifa");
  assert.deepEqual([visitor([...tifaJobs, ...aerithJobs]).rule, visitor([...tifaJobs, ...aerithJobs]).visitor], [4, "Tifa"]);
  // Only one side under 3 is not Barret.
  assert.equal(visitor([...jobs(tifaJobs, 1), ...jobs(aerithJobs, 3)]).visitor, "Aerith");
});

const nightVisit = (report) => report.chapters.flatMap((c) => c.categories.flatMap((g) => g.entries)).find((e) => e.id === "ch14-night-visit");

test("the night-visit entry carries the rule; counts only when there is a save", () => {
  const cleared = nightVisit(buildChoiceReport(makeSave([PROGRESS_FLAGS.gameCleared, 6244, ...tifaJobs, ...jobs(aerithJobs, 2), checkedFirst.tifa])));
  assert.equal(cleared.explain.rules.length, 5);
  assert.deepEqual([cleared.explain.yours.tifa, cleared.explain.yours.aerith, cleared.explain.yours.visitor], [6, 2, "Tifa"]);
  assert.equal(nightVisit(buildFullMap()).explain.yours, null);
});

test("chapters ahead (spoiler switch): the Chapter 14 entry shows the counts so far", () => {
  const early = makeSave([...visitedUpTo(9), started(9), ...jobs(tifaJobs, 5), ...jobs(aerithJobs, 1)]);
  assert.equal(nightVisit(buildChoiceReport(early)), undefined);
  const ahead = nightVisit(buildChoiceReport(early, { showAll: true }));
  assert.equal(ahead.reached, false);
  assert.deepEqual([ahead.explain.yours.tifa, ahead.explain.yours.aerith, ahead.explain.yours.visitor], [5, 1, "Tifa"]);
});

// Chapter Select: replays of Chapters 3, 8 and 10 replace their records, and
// Chapter 14 then uses whatever the save holds.
test("planner: the visitor the save gives now needs no replay", () => {
  const [now] = planAll({ tifa: 6, aerith: 2, first: "tifa" });
  assert.deepEqual([now.visitor, now.already, now.options], ["Tifa", true, []]);
});

test("planner: fewest replays, every alternative, ranges that work together", () => {
  const plans = Object.fromEntries(planAll({ tifa: 6, aerith: 2, first: "tifa" }).map((p) => [p.visitor, p]));
  assert.deepEqual(plans.Barret.options, [[{ chapter: 3, kind: "jobs", who: "Tifa", min: 0, max: 2 }]]);
  // Aerith needs two replays: fewer Tifa jobs and more Aerith jobs, or a tie broken in Chapter 10.
  assert.deepEqual(plans.Aerith.options, [
    [{ chapter: 3, kind: "jobs", who: "Tifa", min: 0, max: 2 }, { chapter: 8, kind: "jobs", who: "Aerith", min: 3, max: 6 }],
    [{ chapter: 8, kind: "jobs", who: "Aerith", min: 6, max: 6 }, { chapter: 10, kind: "checkFirst", who: "Aerith" }],
  ]);
  const tie = Object.fromEntries(planAll({ tifa: 6, aerith: 6, first: "tifa" }).map((p) => [p.visitor, p]));
  assert.deepEqual(tie.Aerith.options, [
    [{ chapter: 3, kind: "jobs", who: "Tifa", min: 0, max: 5 }],
    [{ chapter: 10, kind: "checkFirst", who: "Aerith" }],
  ]);
});

test("planner: every suggested range really gives that visitor", () => {
  const states = [0, 2, 3, 6].flatMap((tifa) => [0, 2, 3, 6].flatMap((aerith) => [null, "aerith", "tifa"].map((first) => ({ tifa, aerith, first }))));
  const range = (step) => (step ? Array.from({ length: step.max - step.min + 1 }, (_, i) => step.min + i) : null);
  states.forEach((state) => planAll(state).forEach((plan) => plan.options.forEach((steps) => {
    const tifas = range(steps.find((s) => s.chapter === 3)) ?? [state.tifa];
    const aeriths = range(steps.find((s) => s.chapter === 8)) ?? [state.aerith];
    const first = steps.find((s) => s.chapter === 10)?.who.toLowerCase() ?? state.first;
    tifas.forEach((tifa) => aeriths.forEach((aerith) => assert.equal(visitorOf({ tifa, aerith, first }), plan.visitor, JSON.stringify({ state, plan, tifa, aerith }))));
  })));
});

test("the game's route record is read alongside the counts; plans only after the ending", () => {
  const replayed = makeSave([PROGRESS_FLAGS.gameCleared, 6243, 6244, ...tifaJobs, ...jobs(aerithJobs, 2)]);
  assert.deepEqual([visitor([6243, 6244, ...tifaJobs]).route, visitor([6242]).route, visitor([]).route], ["Tifa", "Barret", null]);
  const entry = nightVisit(buildChoiceReport(replayed));
  assert.equal(entry.explain.chapterSelect, true);
  assert.equal(entry.explain.plans.length, 3);
  // Before the ending there is no Chapter Select, so no plans.
  const firstRun = nightVisit(buildChoiceReport(makeSave([...visitedUpTo(14), started(14), 6243, 6244, ...tifaJobs])));
  assert.deepEqual([firstRun.explain.chapterSelect, firstRun.explain.plans], [false, null]);
});
