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
import { CHAPTER_COUNT, PROGRESS_FLAGS, SAVE_LAYOUT } from "./save-format.ts";
import {
  CATEGORIES,
  CHAPTER_14_VISITOR,
  CHAPTERS,
  type CategoryId,
  type Chapter,
  type ChoiceEntry,
  type Entry,
  type EntryKind,
  type Flag,
  type TaskEntry,
  type Visitor,
} from "./data/catalogue.ts";
import { planAll, ruleIndexOf, visitorOf, type CheckedFirst, type Plan, type VisitorState } from "./chapter14-planner.ts";

/** Whether a story flag is set in the save being read. */
export type FlagTest = (flag: Flag) => boolean;

export interface Progress {
  readonly gameCleared: boolean;
  /** Chapter numbers reached, in order. */
  readonly reached: readonly number[];
  /** The chapter being played, or null. */
  readonly current: number | null;
}

/** The Chapter 14 visitor rule applied to a save. */
export interface Yours extends VisitorState {
  /** Index of the matching rule in CHAPTER_14_VISITOR.rules. */
  readonly rule: number;
  readonly visitor: Visitor;
  /** The game's own route record, or null when none is set. */
  readonly route: Visitor | null;
}

export interface RuleText {
  readonly visitor: Visitor;
  readonly text: string;
}

export interface Explanation {
  readonly rules: readonly RuleText[];
  /** The save's own numbers, or null without a save. */
  readonly yours: Yours | null;
  /** Chapter Select is open (the game has been cleared). */
  readonly chapterSelect: boolean;
  /** Replay plans, only once Chapter Select is open. */
  readonly plans: readonly Plan[] | null;
}

export interface AnswerView {
  readonly label: string;
  readonly chosen: boolean;
}

export type TaskStatus = "done" | "missed" | "open" | "notReached";

interface EntryViewBase {
  readonly id: string;
  readonly category: CategoryId;
  readonly title: string;
  readonly note: string | undefined;
  readonly reached: boolean;
  readonly explain?: Explanation;
}

export interface ChoiceView extends EntryViewBase {
  readonly kind: "choice";
  readonly multiple: boolean;
  readonly answers: readonly AnswerView[];
}

export interface TaskView extends EntryViewBase {
  readonly kind: "task";
  readonly status: TaskStatus;
}

export type EntryView = ChoiceView | TaskView;

export interface CategoryGroup {
  readonly id: CategoryId;
  readonly label: string;
  readonly entries: readonly EntryView[];
}

export interface ChapterReport {
  readonly number: number;
  readonly title: string;
  readonly reached: boolean;
  readonly categories: readonly CategoryGroup[];
}

export interface ChoiceReport {
  readonly fromSave: boolean;
  readonly showAll: boolean;
  readonly gameCleared: boolean;
  readonly inProgressChapter: number | null;
  readonly chapters: readonly ChapterReport[];
}

export interface ReportOptions {
  /** Include unreached chapters and entries, unmarked (spoilers). */
  readonly showAll?: boolean;
}

interface Gate {
  readonly reached: boolean;
  readonly showAll: boolean;
}

export class SaveFormatError extends Error {}

/** Brand for bytes that have been checked to be a slot save. */
export type SlotSave = Uint8Array & { readonly __slotSave: true };

/** The same bytes, proven to be a slot save; throws SaveFormatError otherwise. */
export function requireSlotSave(bytes: Uint8Array): SlotSave {
  const { size, magic, magicOffset } = SAVE_LAYOUT;
  const found = String.fromCodePoint(...bytes.subarray(magicOffset, magicOffset + magic.length));
  if (found !== magic || bytes.length !== size) {
    throw new SaveFormatError(
      "This isn't an FF7 Remake Intergrade PC slot save. Choose an ff7remake0NN.sav file, " +
        "not ff7remakecommon.sav or ff7remakedevice.sav.",
    );
  }
  return bytes as SlotSave;
}

export function storyFlagReader(bytes: Uint8Array): FlagTest {
  return (flag) => (((bytes[SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)] ?? 0) >> (flag & 7)) & 1) === 1;
}

const chapterNumbers = Array.from({ length: CHAPTER_COUNT }, (_, index) => index + 1);

// Visited flags follow the current timeline (Chapter Select rewinds them), but
// Chapter Select only exists after the ending, so a cleared game has reached
// every chapter.
export function progress(isSet: FlagTest): Progress {
  const gameCleared = isSet(PROGRESS_FLAGS.gameCleared);
  const visited = (n: number): boolean => isSet(PROGRESS_FLAGS.chapterVisitedFirst + n - 1);
  const reached = chapterNumbers.filter((n) => gameCleared || visited(n));
  const current = chapterNumbers.find((n) => isSet(PROGRESS_FLAGS.chapterStartedFirst + n - 1)) ?? null;
  return { gameCleared, reached, current };
}

const reachedWhen = (entry: ChoiceEntry): readonly Flag[] =>
  entry.reachedWhen ?? entry.answers.flatMap((answer) => [...answer.flags, ...(answer.fallbackFlags ?? [])]);

interface ChosenAnswers {
  readonly chosen: readonly boolean[];
  readonly note: string | null;
}

// The answer flags as recorded, falling back to `fallbackFlags` only when no
// answer's own flags are set. Returns which answers are chosen and any note.
function chosenAnswers(entry: ChoiceEntry, isSet: FlagTest): ChosenAnswers {
  const direct = entry.answers.map(({ flags }) => flags.some(isSet));
  if (direct.some(Boolean)) return { chosen: direct, note: null };
  const fallback = entry.answers.map(({ fallbackFlags = [] }) => fallbackFlags.some(isSet));
  const used = entry.answers.find((_, index) => fallback[index]);
  return { chosen: fallback, note: used?.fallbackNote ?? null };
}

const sceneReached = (entry: ChoiceEntry, isSet: FlagTest): boolean =>
  reachedWhen(entry).some(isSet) && (entry.requires ?? []).every(isSet);

function evaluateChoice(entry: ChoiceEntry, isSet: FlagTest): ChoiceView | null {
  if (!sceneReached(entry, isSet)) return null;
  const picked = chosenAnswers(entry, isSet);
  const answers = entry.answers.map(({ label }, index) => ({ label, chosen: picked.chosen[index] ?? false }));
  const note = [entry.note, picked.note].filter(Boolean).join(" ") || undefined;
  // A single-answer question with several answer flags set is a save we don't
  // understand; leave it out rather than mark two answers as "yours".
  const ambiguous = !entry.multiple && answers.filter((answer) => answer.chosen).length > 1;
  return ambiguous
    ? null
    : { kind: "choice", id: entry.id, category: entry.category, title: entry.title, note, multiple: Boolean(entry.multiple), answers, reached: true };
}

function taskStatus(entry: TaskEntry, isSet: FlagTest): TaskStatus {
  if (entry.doneWhen.some(isSet)) return "done";
  if (entry.missedWhen.some(isSet)) return "missed";
  return "open";
}

function evaluateTask(entry: TaskEntry, isSet: FlagTest): TaskView | null {
  const offered = [...entry.offeredWhen, ...entry.doneWhen].some(isSet);
  return offered
    ? { kind: "task", id: entry.id, category: entry.category, title: entry.title, note: entry.note, status: taskStatus(entry, isSet), reached: true }
    : null;
}

// One evaluator per entry kind; the mapped type ties each kind's entry to its view.
interface EntryOfKind { readonly choice: ChoiceEntry; readonly task: TaskEntry }
interface ViewOfKind { readonly choice: ChoiceView; readonly task: TaskView }
type Evaluators = { readonly [K in EntryKind]: (entry: EntryOfKind[K], isSet: FlagTest) => ViewOfKind[K] | null };

const EVALUATORS: Evaluators = { choice: evaluateChoice, task: evaluateTask };

function evaluateOfKind<K extends EntryKind>(entry: EntryOfKind[K] & { readonly kind: K }, isSet: FlagTest): ViewOfKind[K] | null {
  const evaluate: Evaluators[K] = EVALUATORS[entry.kind];
  return evaluate(entry, isSet);
}

/** The entry as the player has seen it, or null if not reached. */
export function evaluateEntry(entry: Entry, isSet: FlagTest): EntryView | null {
  return evaluateOfKind(entry, isSet);
}

const firstChecked = (isSet: FlagTest): CheckedFirst => {
  const { checkedFirst } = CHAPTER_14_VISITOR;
  // Both "first" flags set would mean Aerith: her tie rule is checked first.
  if (isSet(checkedFirst.aerith)) return "aerith";
  return isSet(checkedFirst.tifa) ? "tifa" : null;
};

/**
 * The Chapter 14 visitor rule applied to a save: the two counts, who Cloud
 * checked on first in Chapter 10, which rule (index) matches, and the game's
 * own route record.
 */
export function chapter14Visitor(isSet: FlagTest): Yours {
  const { tifaJobs, aerithJobs, routeRecord } = CHAPTER_14_VISITOR;
  const state = { tifa: tifaJobs.filter(isSet).length, aerith: aerithJobs.filter(isSet).length, first: firstChecked(isSet) };
  const rule = ruleIndexOf(state);
  const route = routeRecord.find(({ flag }) => isSet(flag))?.visitor ?? null;
  return { ...state, rule, visitor: visitorOf(state), route };
}

const VISITOR_RULES: readonly RuleText[] = CHAPTER_14_VISITOR.rules.map(({ visitor, text }) => ({ visitor, text }));

interface ExplanationSource {
  readonly fromSave: boolean;
  readonly gameCleared: boolean;
}

// The rule always; the save's own numbers only when there is a save, and the
// replay plans only once Chapter Select is open (the game has been cleared).
// chapter14Visitor is the only explainer the catalogue names.
function visitorExplanation(isSet: FlagTest, { fromSave, gameCleared }: ExplanationSource): Explanation {
  const yours = fromSave ? chapter14Visitor(isSet) : null;
  const chapterSelect = Boolean(yours && gameCleared);
  const plans = yours && chapterSelect ? planAll({ tifa: yours.tifa, aerith: yours.aerith, first: yours.first }) : null;
  return { rules: VISITOR_RULES, yours, chapterSelect, plans };
}

// Spoiler view of an entry the save hasn't reached: every answer, none marked.
function notReachedEntry(entry: Entry): EntryView {
  const shared = { id: entry.id, category: entry.category, title: entry.title, note: entry.note, reached: false };
  return entry.kind === "choice"
    ? { kind: entry.kind, ...shared, multiple: Boolean(entry.multiple), answers: entry.answers.map(({ label }) => ({ label, chosen: false })) }
    : { kind: entry.kind, ...shared, status: "notReached" };
}

// The spoiler gate for one entry: as the save has it when its chapter and
// scene are reached, unmarked when showAll, otherwise left out (null).
function gatedEntry(entry: Entry, isSet: FlagTest, { reached, showAll }: Gate): EntryView | null {
  const seen = reached ? evaluateEntry(entry, isSet) : null;
  return seen ?? (showAll ? notReachedEntry(entry) : null);
}

function groupByCategory(entries: readonly EntryView[]): CategoryGroup[] {
  return CATEGORIES
    .map(({ id, label }) => ({ id, label, entries: entries.filter((entry) => entry.category === id) }))
    .filter((group) => group.entries.length > 0);
}

interface ReportSource {
  readonly showAll?: boolean;
  readonly fromSave?: boolean;
}

function reportFromFlags(isSet: FlagTest, { showAll = false, fromSave = true }: ReportSource = {}): ChoiceReport {
  const { gameCleared, reached, current } = progress(isSet);
  const explain = visitorExplanation(isSet, { fromSave, gameCleared });
  const entryReport = (entry: Entry, gate: Gate): EntryView[] => {
    const shown = gatedEntry(entry, isSet, gate);
    if (!shown) return [];
    return [entry.kind === "choice" && entry.explain ? { ...shown, explain } : shown];
  };
  const chapterReport = (chapter: Chapter): ChapterReport => {
    const gate = { reached: reached.includes(chapter.number), showAll };
    const entries = chapter.entries.flatMap((entry) => entryReport(entry, gate));
    return { number: chapter.number, title: chapter.title, reached: gate.reached, categories: groupByCategory(entries) };
  };
  const chapters = CHAPTERS
    .filter((chapter) => showAll || reached.includes(chapter.number))
    .map(chapterReport)
    .filter((chapter) => chapter.categories.length > 0);
  // Many of the chapter being played's flags are only written into the save's
  // story flags when the chapter is cleared, so the view mentions the delay.
  return { fromSave, showAll, gameCleared, inProgressChapter: current, chapters };
}

/** @param bytes the whole save file */
export function buildChoiceReport(bytes: Uint8Array, options?: ReportOptions): ChoiceReport {
  return reportFromFlags(storyFlagReader(requireSlotSave(bytes)), options);
}

/** The whole map with nothing marked, for browsing without a save (spoilers). */
export function buildFullMap(): ChoiceReport {
  return reportFromFlags(() => false, { showAll: true, fromSave: false });
}
