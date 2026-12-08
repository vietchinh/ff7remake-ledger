// The Chapter 14 visitor rule, as read from the game's data: one case per rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChoiceReport, buildFullMap, chapter14Visitor, storyFlagReader } from "../src/choice-report.js";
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
