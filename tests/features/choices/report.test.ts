// The Choices report: the spoiler rules (reached chapters and scenes only, no
// hints of more), how answers are marked, and catalogue sanity checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROGRESS_FLAGS } from "../../../src/core/save-format.ts";
import { requireSlotSave, SaveFormatError, type FlagTest } from "../../../src/core/save.ts";
import { buildChoiceReport, evaluateEntry, progress, type ChoiceReport, type ChoiceEntryReport } from "../../../src/features/choices/report.ts";
import { CATEGORIES, CHAPTERS, type Flag } from "../../../src/features/choices/catalogue.ts";
import {
  ALL_CATALOGUE_FLAGS,
  allEntries,
  asChoice,
  asTask,
  catalogueEntry,
  CH3_ALL_JOBS_CLEARED,
  defined,
  findEntry,
  flagsOf,
  makeSave,
  started,
  visited,
  visitedUpTo,
} from "./save-fixtures.ts";

const chapterNumbers = (report: ChoiceReport): number[] => report.chapters.map((chapter) => chapter.number);
const entryIds = (report: ChoiceReport): string[] => allEntries(report).map((entry) => entry.id);
const marks = (entry: ChoiceEntryReport): boolean[] => entry.answers.map((a) => a.chosen);
const choiceIn = (report: ChoiceReport, id: string): ChoiceEntryReport => asChoice(findEntry(report, id));
const evaluateChoice = (id: string, isSet: FlagTest): ChoiceEntryReport => asChoice(evaluateEntry(catalogueEntry(id), isSet));
const statusOf = (id: string, isSet: FlagTest) => asTask(evaluateEntry(catalogueEntry(id), isSet)).status;

test("rejects files that are not slot saves", () => {
  assert.throws(() => buildChoiceReport(requireSlotSave(new Uint8Array(1056))), SaveFormatError);
});

test("reads story flag n from byte 0x42780 + n/8, bit n%8", () => {
  const isSet = flagsOf(makeSave([7063]));
  assert.equal(isSet(7063), true);
  assert.equal(isSet(7062), false);
});

test("a chapter is reached when its Visited flag is set, or after the ending", () => {
  assert.deepEqual(progress(flagsOf(makeSave([...visitedUpTo(3), started(3)]))).reached, [1, 2, 3]);
  assert.equal(progress(flagsOf(makeSave([started(3)]))).current, 3);
  assert.equal(progress(flagsOf(makeSave([PROGRESS_FLAGS.gameCleared]))).reached.length, 18);
});

test("unreached chapters are absent even when their flags are set", () => {
  // A Chapter 3 save whose bitfield also holds later chapters' flags.
  const report = buildChoiceReport(makeSave([...visitedUpTo(3), ...ALL_CATALOGUE_FLAGS]));
  assert.deepEqual(chapterNumbers(report), [3]);
});

test("a fresh save shows nothing and gives no hint of what exists", () => {
  const report = buildChoiceReport(makeSave([visited(1), started(1)]));
  assert.deepEqual(report.chapters, []);
  assert.equal(/\d+ (more|left|remaining)|total/i.exec(JSON.stringify(report)), null);
});

test("inside a reached chapter, unreached choices are absent", () => {
  const report = buildChoiceReport(makeSave([...visitedUpTo(9), 7005, 7024]));
  assert.deepEqual(entryIds(report), ["ch3-chadleys-report"]);
});

test("a reached choice lists every answer and marks the player's", () => {
  const report = buildChoiceReport(makeSave([...visitedUpTo(4), ...CH3_ALL_JOBS_CLEARED, 7063]));
  const choice = choiceIn(report, "ch3-tifa-outfit");
  assert.deepEqual(choice.answers.map((a) => a.label), ["Something refined", "Something… sporty?", "Something exotic?"]);
  assert.deepEqual(marks(choice), [false, true, false]);
});

test("multi-answer entries can mark several answers", () => {
  const seen = evaluateChoice("ch14-night-visit", (flag) => flag === 6244 || flag === 6245);
  assert.deepEqual(marks(seen), [true, false, true]);
});

test("odd jobs appear once offered, with done / missed / open status", () => {
  const id = "ch8-paying-respects";
  assert.equal(evaluateEntry(catalogueEntry(id), () => false), null);
  assert.equal(statusOf(id, (f) => f === 7225), "open");
  assert.equal(statusOf(id, (f) => f === 7225 || f === 7229), "missed");
  assert.equal(statusOf(id, (f) => f === 7225 || f === 7228), "done");
});

test("empty categories are dropped, and categories keep catalogue order", () => {
  const report = buildChoiceReport(makeSave([PROGRESS_FLAGS.gameCleared, 7457, 6244]));
  const ch14 = defined(report.chapters.find((c) => c.number === 14), "Chapter 14");
  assert.deepEqual(ch14.categories.map((g) => g.id), ["sideQuests", "relationships"]);
});

test("the chapter in progress is reported so the view can explain the delay", () => {
  assert.equal(buildChoiceReport(makeSave([...visitedUpTo(5), started(5)])).inProgressChapter, 5);
});

test("catalogue: ids unique, categories known, every bit inside the story bitfield", () => {
  const entries = CHAPTERS.flatMap((c) => c.entries);
  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length);
  const known = new Set(CATEGORIES.map((c) => c.id));
  for (const entry of entries) assert.ok(known.has(entry.category), entry.id);
  for (const flag of ALL_CATALOGUE_FLAGS) assert.ok(Number.isSafeInteger(flag) && flag >= 0 && flag < 0x800 * 8);
});

test("Tifa's question is hidden unless her scene could play (every Chapter 3 odd job cleared)", () => {
  // The game may set the first answer as a default without asking.
  const defaultOnly = buildChoiceReport(makeSave([...visitedUpTo(4), 7062, 7019, 7021, 7022, 7023, 7024]));
  assert.equal(findEntry(defaultOnly, "ch3-tifa-outfit"), undefined);
  const asked = buildChoiceReport(makeSave([...visitedUpTo(4), 7062, ...CH3_ALL_JOBS_CLEARED]));
  assert.deepEqual(marks(choiceIn(asked, "ch3-tifa-outfit")), [true, false, false]);
});

const twoTifaAnswers = (flag: Flag): boolean => [7062, 7063, ...CH3_ALL_JOBS_CLEARED].includes(flag);
const everyFlag = (flag: Flag): boolean => ALL_CATALOGUE_FLAGS.includes(flag);

test("a single-answer choice never has two answers marked", () => {
  assert.equal(evaluateEntry(catalogueEntry("ch3-tifa-outfit"), twoTifaAnswers), null);
  const singleAnswer = CHAPTERS.flatMap((c) => c.entries).filter((entry) => entry.kind === "choice" && !entry.multiple);
  for (const entry of singleAnswer) {
    const seen = evaluateEntry(entry, everyFlag);
    assert.ok(seen === null || asChoice(seen).answers.filter((a) => a.chosen).length <= 1, entry.id);
  }
});

test("pull-up levels appear one by one, only once won", () => {
  const report = buildChoiceReport(makeSave([PROGRESS_FLAGS.gameCleared, 7557]));
  const ids = entryIds(report).filter((id) => id.startsWith("ch14-pullups"));
  assert.deepEqual(ids, ["ch14-pullups-easy"]);
  assert.equal(asTask(findEntry(report, "ch14-pullups-easy")).status, "done");
});

test("Chapter 3: Rat Problem and Nuisance in the Factory follow offered / done / missed", () => {
  const rat = "ch3-rat-problem";
  const nuisance = "ch3-nuisance-in-the-factory";
  assert.equal(evaluateEntry(catalogueEntry(rat), () => false), null);
  assert.equal(statusOf(rat, (f) => f === 7000), "open");
  assert.equal(statusOf(rat, (f) => f === 7000 || f === 7019), "done");
  assert.equal(statusOf(nuisance, (f) => f === 7001 || f === 7026), "missed");
  assert.equal(evaluateEntry(catalogueEntry(nuisance), (f) => f === 7000), null);
});

test("Chapter 1: the bomb timer shows once set, with both lengths listed", () => {
  assert.equal(evaluateEntry(catalogueEntry("ch1-bomb-timer"), () => false), null);
  assert.deepEqual(evaluateChoice("ch1-bomb-timer", (f) => f === 1025).answers, [
    { label: "20 minutes", chosen: false },
    { label: "30 minutes", chosen: true },
  ]);
  const report = buildChoiceReport(makeSave([...visitedUpTo(2), started(2), 1024]));
  assert.deepEqual(chapterNumbers(report), [1]);
  assert.equal(choiceIn(report, "ch1-bomb-timer").answers[0]?.chosen, true);
});

test("Chapter 8: the Leaf House mural marks the one colour set, and hides a save with two", () => {
  const mural = catalogueEntry("ch8-leaf-house-mural");
  assert.equal(evaluateEntry(mural, () => false), null);
  assert.deepEqual(marks(evaluateChoice(mural.id, (f) => f === 6889)), [false, false, true]);
  assert.equal(evaluateEntry(mural, (f) => f === 6887 || f === 6888), null);
});

test("Chapter 10: who Cloud checked on first shows only once Chapter 10 is reached", () => {
  assert.deepEqual(marks(evaluateChoice("ch10-checked-first", (f) => f === 5926)), [true, false]);
  assert.equal(findEntry(buildChoiceReport(makeSave([...visitedUpTo(9), started(9), 5925])), "ch10-checked-first"), undefined);
  assert.equal(choiceIn(buildChoiceReport(makeSave([...visitedUpTo(11), started(11), 5925])), "ch10-checked-first").answers[1]?.chosen, true);
});

test("Chapter 7: the Airbuster parts result marks the one kind set, and needs Chapter 7 reached", () => {
  assert.equal(evaluateEntry(catalogueEntry("ch7-airbuster-parts"), () => false), null);
  assert.deepEqual(marks(evaluateChoice("ch7-airbuster-parts", (f) => f === 5653)), [false, false, false, true]);
  assert.equal(findEntry(buildChoiceReport(makeSave([...visitedUpTo(6), started(6), 5650])), "ch7-airbuster-parts"), undefined);
  assert.equal(choiceIn(buildChoiceReport(makeSave([...visitedUpTo(8), started(8), 5650])), "ch7-airbuster-parts").answers[0]?.chosen, true);
});

const chapter2Report = (flags: readonly Flag[]): ChoiceReport => buildChoiceReport(makeSave([...visitedUpTo(2), started(2), ...flags]));

test("bomb timer: a Hard run's result flag counts as 20 minutes only when no normal flag is set", () => {
  const bomb = (flags: readonly Flag[]): ChoiceEntryReport => choiceIn(chapter2Report(flags), "ch1-bomb-timer");
  const hard = bomb([5098]);
  assert.deepEqual(marks(hard), [true, false]);
  assert.match(hard.note ?? "", /Hard run/);
  const normal30 = bomb([1025, 5098]);
  assert.deepEqual(marks(normal30), [false, true]);
  assert.equal(normal30.note, undefined);
  assert.deepEqual(marks(bomb([1024])), [true, false]);
  assert.equal(findEntry(chapter2Report([]), "ch1-bomb-timer"), undefined);
});
