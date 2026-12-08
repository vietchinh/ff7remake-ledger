// Pure functions: save bytes in, plain report values out. No DOM, no I/O.
//
// Spoiler rules (the user's decisions):
//   1. A chapter the save hasn't reached is left out entirely.
//   2. Inside a reached chapter, only entries whose scene was reached appear.
//   3. Nothing in the report hints that more exists: no totals, no
//      placeholders. Empty categories and empty chapters are dropped.
import { CHAPTER_COUNT, PROGRESS_FLAGS, SAVE_LAYOUT } from "./save-format.js";
import { CATEGORIES, CHAPTERS } from "./data/catalogue.js";

export class SaveFormatError extends Error {}

/** @param {Uint8Array} bytes @returns {Uint8Array} the same bytes, proven to be a slot save */
export function requireSlotSave(bytes) {
  const { size, magic, magicOffset } = SAVE_LAYOUT;
  const found = String.fromCharCode(...bytes.subarray(magicOffset, magicOffset + magic.length));
  if (bytes.length !== size || found !== magic) {
    throw new SaveFormatError(
      "This isn't an FF7 Remake Intergrade PC slot save. Choose an ff7remake0NN.sav file, " +
        "not ff7remakecommon.sav or ff7remakedevice.sav.",
    );
  }
  return bytes;
}

/** @returns {(flag: number) => boolean} */
export function storyFlagReader(bytes) {
  return (flag) => ((bytes[SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)] >> (flag & 7)) & 1) === 1;
}

const chapterNumbers = Array.from({ length: CHAPTER_COUNT }, (_, i) => i + 1);

// Visited flags follow the current timeline (Chapter Select rewinds them), but
// Chapter Select only exists after the ending, so a cleared game has reached
// every chapter.
export function progress(isSet) {
  const gameCleared = isSet(PROGRESS_FLAGS.gameCleared);
  const visited = (n) => isSet(PROGRESS_FLAGS.chapterVisitedFirst + n - 1);
  const reached = chapterNumbers.filter((n) => gameCleared || visited(n));
  const current = chapterNumbers.find((n) => isSet(PROGRESS_FLAGS.chapterStartedFirst + n - 1)) ?? null;
  return { gameCleared, reached, current };
}

const reachedWhen = (entry) => entry.reachedWhen ?? entry.answers.flatMap((answer) => answer.flags);

const sceneReached = (entry, isSet) => reachedWhen(entry).some(isSet) && (entry.requires ?? []).every(isSet);

function evaluateChoice(entry, isSet) {
  if (!sceneReached(entry, isSet)) return null;
  const answers = entry.answers.map(({ label, flags }) => ({ label, chosen: flags.some(isSet) }));
  // A single-answer question with several answer flags set is a save we don't
  // understand; leave it out rather than mark two answers as "yours".
  if (!entry.multiple && answers.filter((answer) => answer.chosen).length > 1) return null;
  return { kind: "choice", id: entry.id, category: entry.category, title: entry.title, note: entry.note, multiple: Boolean(entry.multiple), answers };
}

function taskStatus(entry, isSet) {
  if (entry.doneWhen.some(isSet)) return "done";
  if (entry.missedWhen.some(isSet)) return "missed";
  return "open";
}

function evaluateTask(entry, isSet) {
  const offered = [...entry.offeredWhen, ...entry.doneWhen].some(isSet);
  if (!offered) return null;
  return { kind: "task", id: entry.id, category: entry.category, title: entry.title, note: entry.note, status: taskStatus(entry, isSet) };
}

const EVALUATORS = { choice: evaluateChoice, task: evaluateTask };

/** @returns {object|null} the entry as the player has seen it, or null if not reached */
export function evaluateEntry(entry, isSet) {
  return EVALUATORS[entry.kind](entry, isSet);
}

function groupByCategory(entries) {
  return CATEGORIES
    .map(({ id, label }) => ({ id, label, entries: entries.filter((entry) => entry.category === id) }))
    .filter((group) => group.entries.length > 0);
}

function chapterReport(chapter, isSet) {
  const visible = chapter.entries.map((entry) => evaluateEntry(entry, isSet)).filter(Boolean);
  return { number: chapter.number, title: chapter.title, categories: groupByCategory(visible) };
}

/** @param {Uint8Array} bytes the whole save file */
export function buildChoiceReport(bytes) {
  const isSet = storyFlagReader(requireSlotSave(bytes));
  const { gameCleared, reached, current } = progress(isSet);
  const chapters = CHAPTERS
    .filter((chapter) => reached.includes(chapter.number))
    .map((chapter) => chapterReport(chapter, isSet))
    .filter((chapter) => chapter.categories.length > 0);
  // Many of the chapter being played's flags are only written into the save's
  // story flags when the chapter is cleared, so the view mentions the delay.
  return { gameCleared, inProgressChapter: current, chapters };
}
