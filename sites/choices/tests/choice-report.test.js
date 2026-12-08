import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChoiceReport, evaluateEntry, progress, SaveFormatError, storyFlagReader } from "../src/choice-report.js";
import { PROGRESS_FLAGS } from "../src/save-format.js";
import { CATEGORIES, CHAPTERS } from "../src/data/catalogue.js";
import { ALL_CATALOGUE_FLAGS, CH3_ALL_JOBS_CLEARED, makeSave, started, visited, visitedUpTo } from "./save-fixtures.js";

const chapterNumbers = (report) => report.chapters.map((chapter) => chapter.number);
const entryIds = (report) => report.chapters.flatMap((c) => c.categories.flatMap((g) => g.entries.map((e) => e.id)));
const findEntry = (report, id) =>
  report.chapters.flatMap((c) => c.categories.flatMap((g) => g.entries)).find((entry) => entry.id === id);

test("rejects files that are not slot saves", () => {
  assert.throws(() => buildChoiceReport(new Uint8Array(1056)), SaveFormatError);
});

test("reads story flag n from byte 0x42780 + n/8, bit n%8", () => {
  const isSet = storyFlagReader(makeSave([7063]));
  assert.equal(isSet(7063), true);
  assert.equal(isSet(7062), false);
});

test("a chapter is reached when its Visited flag is set, or after the ending", () => {
  assert.deepEqual(progress(storyFlagReader(makeSave([...visitedUpTo(3), started(3)]))).reached, [1, 2, 3]);
  assert.equal(progress(storyFlagReader(makeSave([started(3)]))).current, 3);
  assert.equal(progress(storyFlagReader(makeSave([PROGRESS_FLAGS.gameCleared]))).reached.length, 18);
});

test("unreached chapters are absent even when their flags are set", () => {
  // A Chapter 3 save whose bitfield also holds later chapters' flags.
  const report = buildChoiceReport(makeSave([...visitedUpTo(3), ...ALL_CATALOGUE_FLAGS]));
  assert.deepEqual(chapterNumbers(report), [3]);
});

test("a fresh save shows nothing and gives no hint of what exists", () => {
  const report = buildChoiceReport(makeSave([visited(1), started(1)]));
  assert.deepEqual(report.chapters, []);
  assert.equal(JSON.stringify(report).match(/\d+ (more|left|remaining)|total/i), null);
});

test("inside a reached chapter, unreached choices are absent", () => {
  const report = buildChoiceReport(makeSave([...visitedUpTo(9), 7005, 7024]));
  assert.deepEqual(entryIds(report), ["ch3-chadleys-report"]);
});

test("a reached choice lists every answer and marks the player's", () => {
  const report = buildChoiceReport(makeSave([...visitedUpTo(4), ...CH3_ALL_JOBS_CLEARED, 7063]));
  const choice = findEntry(report, "ch3-tifa-outfit");
  assert.deepEqual(choice.answers.map((a) => a.label), ["Something refined", "Something… sporty?", "Something exotic?"]);
  assert.deepEqual(choice.answers.map((a) => a.chosen), [false, true, false]);
});

test("multi-answer entries can mark several answers", () => {
  const entry = CHAPTERS.find((c) => c.number === 14).entries.find((e) => e.id === "ch14-night-visit");
  const seen = evaluateEntry(entry, (flag) => flag === 6244 || flag === 6245);
  assert.deepEqual(seen.answers.map((a) => a.chosen), [true, false, true]);
});

test("odd jobs appear once offered, with done / missed / open status", () => {
  const entry = CHAPTERS.find((c) => c.number === 8).entries.find((e) => e.id === "ch8-paying-respects");
  assert.equal(evaluateEntry(entry, () => false), null);
  assert.equal(evaluateEntry(entry, (f) => f === 7225).status, "open");
  assert.equal(evaluateEntry(entry, (f) => f === 7225 || f === 7229).status, "missed");
  assert.equal(evaluateEntry(entry, (f) => f === 7225 || f === 7228).status, "done");
});

test("empty categories are dropped, and categories keep catalogue order", () => {
  const report = buildChoiceReport(makeSave([PROGRESS_FLAGS.gameCleared, 7457, 6244]));
  const ch14 = report.chapters.find((c) => c.number === 14);
  assert.deepEqual(ch14.categories.map((g) => g.id), ["sideQuests", "relationships"]);
});

test("the chapter in progress is reported so the view can explain the delay", () => {
  assert.equal(buildChoiceReport(makeSave([...visitedUpTo(5), started(5)])).inProgressChapter, 5);
});

test("catalogue: ids unique, categories known, every bit inside the story bitfield", () => {
  const entries = CHAPTERS.flatMap((c) => c.entries);
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  const known = new Set(CATEGORIES.map((c) => c.id));
  entries.forEach((e) => assert.ok(known.has(e.category), e.id));
  ALL_CATALOGUE_FLAGS.forEach((flag) => assert.ok(Number.isInteger(flag) && flag >= 0 && flag < 0x800 * 8));
});

const catalogueEntry = (id) => CHAPTERS.flatMap((c) => c.entries).find((e) => e.id === id);

test("Tifa's question is hidden unless her scene could play (every Chapter 3 odd job cleared)", () => {
  // The game may set the first answer as a default without asking.
  const defaultOnly = buildChoiceReport(makeSave([...visitedUpTo(4), 7062, 7019, 7021, 7022, 7023, 7024]));
  assert.equal(findEntry(defaultOnly, "ch3-tifa-outfit"), undefined);
  const asked = buildChoiceReport(makeSave([...visitedUpTo(4), 7062, ...CH3_ALL_JOBS_CLEARED]));
  assert.deepEqual(findEntry(asked, "ch3-tifa-outfit").answers.map((a) => a.chosen), [true, false, false]);
});

test("a single-answer choice never has two answers marked", () => {
  const isSet = (flag) => [7062, 7063, ...CH3_ALL_JOBS_CLEARED].includes(flag);
  assert.equal(evaluateEntry(catalogueEntry("ch3-tifa-outfit"), isSet), null);
  const everyFlag = (flag) => ALL_CATALOGUE_FLAGS.includes(flag);
  CHAPTERS.flatMap((c) => c.entries).filter((e) => e.kind === "choice" && !e.multiple).forEach((entry) => {
    const seen = evaluateEntry(entry, everyFlag);
    assert.ok(seen === null || seen.answers.filter((a) => a.chosen).length <= 1, entry.id);
  });
});

test("pull-up levels appear one by one, only once won", () => {
  const report = buildChoiceReport(makeSave([PROGRESS_FLAGS.gameCleared, 7557]));
  const ids = entryIds(report).filter((id) => id.startsWith("ch14-pullups"));
  assert.deepEqual(ids, ["ch14-pullups-easy"]);
  assert.equal(findEntry(report, "ch14-pullups-easy").status, "done");
});

test("Chapter 3: Rat Problem and Nuisance in the Factory follow offered / done / missed", () => {
  const ch3 = CHAPTERS.find((c) => c.number === 3).entries;
  const rat = ch3.find((e) => e.id === "ch3-rat-problem");
  const nuisance = ch3.find((e) => e.id === "ch3-nuisance-in-the-factory");
  assert.equal(evaluateEntry(rat, () => false), null);
  assert.equal(evaluateEntry(rat, (f) => f === 7000).status, "open");
  assert.equal(evaluateEntry(rat, (f) => f === 7000 || f === 7019).status, "done");
  assert.equal(evaluateEntry(nuisance, (f) => f === 7001 || f === 7026).status, "missed");
  assert.equal(evaluateEntry(nuisance, (f) => f === 7000), null);
});

test("Chapter 1: the bomb timer shows once set, with both lengths listed", () => {
  const timer = CHAPTERS.find((c) => c.number === 1).entries.find((e) => e.id === "ch1-bomb-timer");
  assert.equal(evaluateEntry(timer, () => false), null);
  assert.deepEqual(evaluateEntry(timer, (f) => f === 1025).answers, [
    { label: "20 minutes", chosen: false },
    { label: "30 minutes", chosen: true },
  ]);
  const report = buildChoiceReport(makeSave([...visitedUpTo(2), started(2), 1024]));
  assert.deepEqual(chapterNumbers(report), [1]);
  assert.equal(findEntry(report, "ch1-bomb-timer").answers[0].chosen, true);
});

test("Chapter 8: the Leaf House mural marks the one colour set, and hides a save with two", () => {
  const mural = CHAPTERS.find((c) => c.number === 8).entries.find((e) => e.id === "ch8-leaf-house-mural");
  assert.equal(evaluateEntry(mural, () => false), null);
  assert.deepEqual(evaluateEntry(mural, (f) => f === 6889).answers.map((a) => a.chosen), [false, false, true]);
  assert.equal(evaluateEntry(mural, (f) => f === 6887 || f === 6888), null);
});

test("Chapter 10: who Cloud checked on first shows only once Chapter 10 is reached", () => {
  const first = CHAPTERS.find((c) => c.number === 10).entries.find((e) => e.id === "ch10-checked-first");
  assert.deepEqual(evaluateEntry(first, (f) => f === 5926).answers.map((a) => a.chosen), [true, false]);
  assert.equal(findEntry(buildChoiceReport(makeSave([...visitedUpTo(9), started(9), 5925])), "ch10-checked-first"), undefined);
  assert.equal(findEntry(buildChoiceReport(makeSave([...visitedUpTo(11), started(11), 5925])), "ch10-checked-first").answers[1].chosen, true);
});

test("Chapter 7: the Airbuster parts result marks the one kind set, and needs Chapter 7 reached", () => {
  const parts = CHAPTERS.find((c) => c.number === 7).entries.find((e) => e.id === "ch7-airbuster-parts");
  assert.equal(evaluateEntry(parts, () => false), null);
  assert.deepEqual(evaluateEntry(parts, (f) => f === 5653).answers.map((a) => a.chosen), [false, false, false, true]);
  assert.equal(findEntry(buildChoiceReport(makeSave([...visitedUpTo(6), started(6), 5650])), "ch7-airbuster-parts"), undefined);
  assert.equal(findEntry(buildChoiceReport(makeSave([...visitedUpTo(8), started(8), 5650])), "ch7-airbuster-parts").answers[0].chosen, true);
});

test("bomb timer: a Hard run's result flag counts as 20 minutes only when no normal flag is set", () => {
  const bomb = (flags) => findEntry(buildChoiceReport(makeSave([...visitedUpTo(2), started(2), ...flags])), "ch1-bomb-timer");
  const marks = (entry) => entry.answers.map((a) => a.chosen);
  const hard = bomb([5098]);
  assert.deepEqual(marks(hard), [true, false]);
  assert.match(hard.note, /Hard run/);
  const normal30 = bomb([1025, 5098]);
  assert.deepEqual(marks(normal30), [false, true]);
  assert.equal(normal30.note, undefined);
  assert.deepEqual(marks(bomb([1024])), [true, false]);
  assert.equal(bomb([]), undefined);
});
