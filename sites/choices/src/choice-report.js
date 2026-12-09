// Pure functions: save bytes in, plain report values out. No DOM, no I/O.
//
// Spoiler rules (the user's decisions):
//   1. A chapter the save hasn't reached is left out entirely.
//   2. Inside a reached chapter, only entries whose scene was reached appear.
//   3. Nothing in the report hints that more exists: no totals, no
//      placeholders. Empty categories and empty chapters are dropped.
// The one exception is opt-in: with { showAll: true } (the page's "Show every
// choice" switch) every catalogued chapter and entry is included, and what the
// save hasn't reached is flagged `reached: false` with nothing marked.
import { CHAPTER_COUNT, PROGRESS_FLAGS, SAVE_LAYOUT } from "./save-format.js";
import { CATEGORIES, CHAPTER_14_VISITOR, CHAPTERS } from "./data/catalogue.js";
import { planAll } from "./chapter14-planner.js";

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

const reachedWhen = (entry) => entry.reachedWhen ?? entry.answers.flatMap((answer) => [...answer.flags, ...(answer.fallbackFlags ?? [])]);

// The answer flags as recorded, falling back to `fallbackFlags` only when no
// answer's own flags are set. Returns which answers are chosen and any note.
function chosenAnswers(entry, isSet) {
  const direct = entry.answers.map(({ flags }) => flags.some(isSet));
  if (direct.some(Boolean)) return { chosen: direct, note: null };
  const fallback = entry.answers.map(({ fallbackFlags = [] }) => fallbackFlags.some(isSet));
  const used = entry.answers.find((answer, i) => fallback[i]);
  return { chosen: fallback, note: used?.fallbackNote ?? null };
}

const sceneReached = (entry, isSet) => reachedWhen(entry).some(isSet) && (entry.requires ?? []).every(isSet);

function evaluateChoice(entry, isSet) {
  if (!sceneReached(entry, isSet)) return null;
  const picked = chosenAnswers(entry, isSet);
  const answers = entry.answers.map(({ label }, i) => ({ label, chosen: picked.chosen[i] }));
  const note = [entry.note, picked.note].filter(Boolean).join(" ") || undefined;
  // A single-answer question with several answer flags set is a save we don't
  // understand; leave it out rather than mark two answers as "yours".
  if (!entry.multiple && answers.filter((answer) => answer.chosen).length > 1) return null;
  return { kind: "choice", id: entry.id, category: entry.category, title: entry.title, note, multiple: Boolean(entry.multiple), answers, reached: true };
}

function taskStatus(entry, isSet) {
  if (entry.doneWhen.some(isSet)) return "done";
  if (entry.missedWhen.some(isSet)) return "missed";
  return "open";
}

function evaluateTask(entry, isSet) {
  const offered = [...entry.offeredWhen, ...entry.doneWhen].some(isSet);
  if (!offered) return null;
  return { kind: "task", id: entry.id, category: entry.category, title: entry.title, note: entry.note, status: taskStatus(entry, isSet), reached: true };
}

const EVALUATORS = { choice: evaluateChoice, task: evaluateTask };

/** @returns {object|null} the entry as the player has seen it, or null if not reached */
export function evaluateEntry(entry, isSet) {
  return EVALUATORS[entry.kind](entry, isSet);
}

/**
 * The Chapter 14 visitor rule applied to a save: the two counts, who Cloud
 * checked on first in Chapter 10, and which rule (index) matches.
 */
export function chapter14Visitor(isSet) {
  const { tifaJobs, aerithJobs, checkedFirst, lastResult, rules } = CHAPTER_14_VISITOR;
  const counts = {
    tifa: tifaJobs.filter(isSet).length,
    aerith: aerithJobs.filter(isSet).length,
    aerithFirst: isSet(checkedFirst.aerith),
    tifaFirst: isSet(checkedFirst.tifa),
  };
  const rule = rules.findIndex((r) => r.test(counts));
  const lastTime = lastResult.find(({ flag }) => isSet(flag))?.visitor ?? null;
  return { ...counts, rule, visitor: rules[rule].visitor, lastTime };
}

// After the ending, Chapter Select can replay Chapters 3, 8 and 10 to change
// the counts: a plan for each visitor.
function chapter14Plans(yours) {
  const first = yours.aerithFirst ? "aerith" : yours.tifaFirst ? "tifa" : null;
  return planAll({ tifa: yours.tifa, aerith: yours.aerith, first });
}

const EXPLAINERS = { chapter14Visitor };
const PLANNERS = { chapter14Visitor: chapter14Plans };

// The rule always; the save's own numbers only when there is a save, and the
// replay plans only once Chapter Select is open (the game has been cleared).
function explanation(entry, isSet, { fromSave, gameCleared }) {
  if (!entry.explain) return {};
  const rules = CHAPTER_14_VISITOR.rules.map(({ visitor, text }) => ({ visitor, text }));
  const yours = fromSave ? EXPLAINERS[entry.explain](isSet) : null;
  const plans = yours && gameCleared ? PLANNERS[entry.explain](yours) : null;
  return { explain: { rules, yours, chapterSelect: Boolean(yours && gameCleared), plans } };
}

// Spoiler view of an entry the save hasn't reached: every answer, none marked.
function notReachedEntry(entry) {
  const shared = { kind: entry.kind, id: entry.id, category: entry.category, title: entry.title, note: entry.note, reached: false };
  return entry.kind === "choice"
    ? { ...shared, multiple: Boolean(entry.multiple), answers: entry.answers.map(({ label }) => ({ label, chosen: false })) }
    : { ...shared, status: "notReached" };
}

function groupByCategory(entries) {
  return CATEGORIES
    .map(({ id, label }) => ({ id, label, entries: entries.filter((entry) => entry.category === id) }))
    .filter((group) => group.entries.length > 0);
}

function chapterReport(chapter, isSet, { reached, showAll, fromSave, gameCleared }) {
  const shown = (entry) => (reached ? evaluateEntry(entry, isSet) : null) ?? (showAll ? notReachedEntry(entry) : null);
  const evaluate = (entry) => {
    const report = shown(entry);
    return report && { ...report, ...explanation(entry, isSet, { fromSave, gameCleared }) };
  };
  const visible = chapter.entries.map(evaluate).filter(Boolean);
  return { number: chapter.number, title: chapter.title, reached, categories: groupByCategory(visible) };
}

function reportFromFlags(isSet, { showAll = false, fromSave = true } = {}) {
  const { gameCleared, reached, current } = progress(isSet);
  const chapters = CHAPTERS
    .filter((chapter) => showAll || reached.includes(chapter.number))
    .map((chapter) => chapterReport(chapter, isSet, { reached: reached.includes(chapter.number), showAll, fromSave, gameCleared }))
    .filter((chapter) => chapter.categories.length > 0);
  // Many of the chapter being played's flags are only written into the save's
  // story flags when the chapter is cleared, so the view mentions the delay.
  return { fromSave, showAll, gameCleared, inProgressChapter: current, chapters };
}

/**
 * @param {Uint8Array} bytes the whole save file
 * @param {{showAll?: boolean}} [options] showAll: include unreached chapters and entries (spoilers)
 */
export function buildChoiceReport(bytes, options) {
  return reportFromFlags(storyFlagReader(requireSlotSave(bytes)), options);
}

/** The whole map with nothing marked, for browsing without a save (spoilers). */
export function buildFullMap() {
  return reportFromFlags(() => false, { showAll: true, fromSave: false });
}
