// The Chapter 14 visitor rule, as read from the game's data: one case per rule.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFullMap, chapter14Visitor, type ChoiceReport, type Explanation, type YourVisitor } from "../../../src/features/choices/report.ts";
import { planAll, visitorOf, type CheckedFirst, type JobsStep, type Plan, type Step, type VisitorState } from "../../../src/features/choices/planner.ts";
import { CHAPTER_14_VISITOR, type Flag, type Visitor } from "../../../src/features/choices/catalogue.ts";
import { PROGRESS_FLAGS } from "../../../src/core/save-format.ts";
import { installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { asChoice, defined, findEntry, flagsOf, makeSave, started, visitedUpTo, reportFor } from "./save-fixtures.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/choices/view.ts");

const { tifaJobs, aerithJobs, checkedFirst } = CHAPTER_14_VISITOR;
const visitor = (flags: readonly Flag[]): YourVisitor => chapter14Visitor(flagsOf(makeSave(flags)));
const jobs = (list: readonly Flag[], n: number): Flag[] => list.slice(0, n);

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

const nightVisit = (report: ChoiceReport) => findEntry(report, "ch14-night-visit");
const explainOf = (report: ChoiceReport): Explanation => defined(asChoice(nightVisit(report)).explain, "explain");
const yoursOf = (report: ChoiceReport): YourVisitor => defined(explainOf(report).yours, "yours");
const byVisitor = (plans: readonly Plan[]): Map<Visitor, Plan> => new Map(plans.map((p) => [p.visitor, p]));
const optionsOf = (plans: Map<Visitor, Plan>, who: Visitor) => defined(plans.get(who), who).options;

test("the night-visit entry carries the rule (missed, once the scene is played); counts only when there is a save", () => {
  const cleared = reportFor(makeSave([PROGRESS_FLAGS.gameCleared, started(14), 6244, ...tifaJobs, ...jobs(aerithJobs, 2), checkedFirst.tifa]), "missed");
  assert.equal(explainOf(cleared).rules.length, 5);
  const yours = yoursOf(cleared);
  assert.deepEqual([yours.tifa, yours.aerith, yours.visitor], [6, 2, "Tifa"]);
  assert.equal(explainOf(buildFullMap()).yours, null);
});

test("everything (spoilers): the Chapter 14 entry shows the counts so far", () => {
  const early = makeSave([...visitedUpTo(9), started(9), ...jobs(tifaJobs, 5), ...jobs(aerithJobs, 1)]);
  assert.equal(nightVisit(reportFor(early)), undefined);
  const ahead = reportFor(early, "all");
  assert.equal(nightVisit(ahead)?.seen, false);
  const yours = yoursOf(ahead);
  assert.deepEqual([yours.tifa, yours.aerith, yours.visitor], [5, 1, "Tifa"]);
});

// Chapter Select: replays of Chapters 3, 8 and 10 replace their records, and
// Chapter 14 then uses whatever the save holds.
test("planner: the visitor the save gives now needs no replay", () => {
  const now = defined(planAll({ tifa: 6, aerith: 2, first: "tifa" })[0], "plan");
  assert.deepEqual([now.visitor, now.already, now.options], ["Tifa", true, []]);
});

test("planner: fewest replays, every alternative, ranges that work together", () => {
  const plans = byVisitor(planAll({ tifa: 6, aerith: 2, first: "tifa" }));
  assert.deepEqual(optionsOf(plans, "Barret"), [[{ chapter: 3, kind: "jobs", who: "Tifa", min: 0, max: 2 }]]);
  // Aerith needs two replays: fewer Tifa jobs and more Aerith jobs, or a tie broken in Chapter 10.
  assert.deepEqual(optionsOf(plans, "Aerith"), [
    [{ chapter: 3, kind: "jobs", who: "Tifa", min: 0, max: 2 }, { chapter: 8, kind: "jobs", who: "Aerith", min: 3, max: 6 }],
    [{ chapter: 8, kind: "jobs", who: "Aerith", min: 6, max: 6 }, { chapter: 10, kind: "checkFirst", who: "Aerith" }],
  ]);
  const tie = byVisitor(planAll({ tifa: 6, aerith: 6, first: "tifa" }));
  assert.deepEqual(optionsOf(tie, "Aerith"), [
    [{ chapter: 3, kind: "jobs", who: "Tifa", min: 0, max: 5 }],
    [{ chapter: 10, kind: "checkFirst", who: "Aerith" }],
  ]);
});

const isJobs = (step: Step): step is JobsStep => step.kind === "jobs";
const range = (step: JobsStep | undefined): number[] | null => (step ? Array.from({ length: step.max - step.min + 1 }, (_, index) => step.min + index) : null);

test("planner: every suggested range really gives that visitor", () => {
  const firsts: readonly CheckedFirst[] = [null, "aerith", "tifa"];
  const states: VisitorState[] = [0, 2, 3, 6].flatMap((tifa) => [0, 2, 3, 6].flatMap((aerith) => firsts.map((first) => ({ tifa, aerith, first }))));
  const firstOf = (steps: readonly Step[], state: VisitorState): CheckedFirst => {
    const sewer = steps.find((s) => s.kind === "checkFirst");
    if (!sewer) return state.first;
    return sewer.who === "Aerith" ? "aerith" : "tifa";
  };
  const checkSteps = (state: VisitorState, plan: Plan, steps: readonly Step[]): void => {
    const tifas = range(steps.filter(isJobs).find((s) => s.chapter === 3)) ?? [state.tifa];
    const aeriths = range(steps.filter(isJobs).find((s) => s.chapter === 8)) ?? [state.aerith];
    const first = firstOf(steps, state);
    for (const tifa of tifas) {
      for (const aerith of aeriths) assert.equal(visitorOf({ tifa, aerith, first }), plan.visitor, JSON.stringify({ state, plan, tifa, aerith }));
    }
  };
  for (const state of states) {
    for (const plan of planAll(state)) {
      for (const steps of plan.options) checkSteps(state, plan, steps);
    }
  }
});

test("the game's route record is read alongside the counts; plans only after the ending", () => {
  const replayed = makeSave([PROGRESS_FLAGS.gameCleared, started(14), 6243, 6244, ...tifaJobs, ...jobs(aerithJobs, 2)]);
  assert.deepEqual([visitor([6243, 6244, ...tifaJobs]).route, visitor([6242]).route, visitor([]).route], ["Tifa", "Barret", null]);
  const explain = explainOf(reportFor(replayed, "missed"));
  assert.equal(explain.chapterSelect, true);
  assert.equal(explain.plans?.length, 3);
  // Before the ending there is no Chapter Select, so no plans.
  const firstRun = explainOf(reportFor(makeSave([...visitedUpTo(14), started(14), 6243, 6244, ...tifaJobs]), "missed"));
  assert.deepEqual([firstRun.chapterSelect, firstRun.plans], [false, null]);
});

test("before the night-visit scene (no visitor flag), missed lists the entry but not the prediction or the rule", () => {
  const report = reportFor(makeSave([...visitedUpTo(14), started(14), ...tifaJobs]), "missed");
  const entry = asChoice(nightVisit(report));
  assert.equal(entry.seen, false);
  assert.equal(entry.explain, undefined);
  const text = renderedText(renderReport(report));
  assert.match(text, /Who joined Cloud on the sleepless night\s*Not reached/);
  assert.doesNotMatch(text, /Your save so far|How the game decides|Plan a different visitor/);
  // Everything shows them.
  assert.match(renderedText(renderReport(reportFor(makeSave([...visitedUpTo(14), started(14), ...tifaJobs]), "all"))), /Your save so far: [\s\S]*How the game decides/);
});

test("seen at Chapter 14 shows only the visitor the save saw: no other names, no rule, no planner", () => {
  const save = makeSave([PROGRESS_FLAGS.gameCleared, started(14), 6244, 6243, ...tifaJobs, checkedFirst.tifa]);
  const entry = asChoice(nightVisit(reportFor(save)));
  assert.deepEqual(entry.answers.map((answer) => answer.label), ["Tifa"]);
  assert.equal(entry.explain, undefined);
  const text = renderedText(renderReport(reportFor(save)));
  const block = text.slice(text.indexOf("Who joined Cloud on the sleepless night"));
  assert.doesNotMatch(block, /Aerith|Barret|How the game decides|Plan a different visitor/);
});
