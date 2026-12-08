import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChoiceReport, evaluateEntry, progress, SaveFormatError, storyFlagReader } from "../src/choice-report.js";
import { PROGRESS_FLAGS, SAVE_LAYOUT } from "../src/save-format.js";
import { CATEGORIES, CHAPTERS } from "../src/data/catalogue.js";

const visited = (n) => PROGRESS_FLAGS.chapterVisitedFirst + n - 1;
const started = (n) => PROGRESS_FLAGS.chapterStartedFirst + n - 1;
const visitedUpTo = (n) => Array.from({ length: n }, (_, i) => visited(i + 1));

function makeSave(flags = []) {
  const bytes = new Uint8Array(SAVE_LAYOUT.size);
  bytes.set(new TextEncoder().encode(SAVE_LAYOUT.magic), SAVE_LAYOUT.magicOffset);
  flags.forEach((flag) => { bytes[SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)] |= 1 << (flag & 7); });
  return bytes;
}

const chapterNumbers = (report) => report.chapters.map((chapter) => chapter.number);
const entryIds = (report) => report.chapters.flatMap((c) => c.categories.flatMap((g) => g.entries.map((e) => e.id)));
const findEntry = (report, id) =>
  report.chapters.flatMap((c) => c.categories.flatMap((g) => g.entries)).find((entry) => entry.id === id);

// Every catalogue flag set: the most a save could ever reveal.
const ALL_CATALOGUE_FLAGS = CHAPTERS.flatMap((chapter) =>
  chapter.entries.flatMap((entry) => [
    ...(entry.answers ?? []).flatMap((answer) => answer.flags),
    ...(entry.offeredWhen ?? []),
    ...(entry.doneWhen ?? []),
  ]));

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
  const report = buildChoiceReport(makeSave([...visitedUpTo(4), 7063]));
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
