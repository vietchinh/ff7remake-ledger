// Pure functions: a validated SlotSave in, plain report values out. No DOM, no I/O.
//
// Spoiler rules (the user's decisions):
//   1. A chapter the save hasn't reached is left out entirely.
//   2. Inside a reached chapter, only entries whose scene was reached appear.
//   3. Nothing in the report hints that more exists: no totals, no
//      placeholders. Empty categories and empty chapters are dropped.
// The one exception is opt-in: with { showAll: true } (the page's spoiler
// switch, "Show chapters ahead of you too") every catalogued chapter and entry
// is included, and what the save hasn't reached is flagged `reached: false`
// with nothing marked.
import { CHAPTER_NUMBERS, PROGRESS_FLAGS } from "../../core/save-format.ts";
import { isGameCleared, startedChapter, storyFlags, type FlagTest, type SlotSave } from "../../core/save.ts";
import {
  CATEGORIES,
  CHAPTER_14_VISITOR,
  CHAPTERS,
  type CategoryId,
  type Chapter,
  type ChoiceEntry,
  type Entry,
  type Flag,
  type TaskEntry,
  type Visitor,
} from "./catalogue.ts";
import { matchingRule, planAll, type CheckedFirst, type Plan, type VisitorState } from "./planner.ts";

export interface Progress {
  readonly gameCleared: boolean;
  /** Chapter numbers reached, in order. */
  readonly reached: readonly number[];
  /** The chapter being played, or null. */
  readonly current: number | null;
}

/** The Chapter 14 visitor rule applied to a save (the view's "Your save" line). */
export interface YourVisitor extends VisitorState {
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
  readonly yours: YourVisitor | null;
  /** Chapter Select is open (the game has been cleared). */
  readonly chapterSelect: boolean;
  /** Replay plans, only once Chapter Select is open. */
  readonly plans: readonly Plan[] | null;
}

/** One answer of a choice; `chosen` marks the player's. */
export interface MarkedAnswer {
  readonly label: string;
  readonly chosen: boolean;
}

export type TaskStatus = "done" | "missed" | "open" | "notReached";

interface EntryReportBase {
  readonly id: string;
  readonly category: CategoryId;
  readonly title: string;
  readonly note: string | undefined;
  /** False only with showAll: an entry the save hasn't reached, nothing marked. */
  readonly reached: boolean;
  readonly explain?: Explanation;
}

export interface ChoiceEntryReport extends EntryReportBase {
  readonly kind: "choice";
  readonly multiple: boolean;
  readonly answers: readonly MarkedAnswer[];
}

export interface TaskEntryReport extends EntryReportBase {
  readonly kind: "task";
  readonly status: TaskStatus;
}

/** A catalogue entry (ChoiceEntry or TaskEntry) as the report shows it. */
export type EntryReport = ChoiceEntryReport | TaskEntryReport;

export interface CategoryGroup {
  readonly id: CategoryId;
  readonly label: string;
  readonly entries: readonly EntryReport[];
}

export interface ChapterReport {
  readonly number: number;
  readonly title: string;
  readonly reached: boolean;
  readonly categories: readonly CategoryGroup[];
}

export interface ChoiceReport {
  /** False for the full map shown without a save. */
  readonly fromSave: boolean;
  readonly showAll: boolean;
  readonly gameCleared: boolean;
  /**
   * The chapter being played. Many of its flags only reach the save's story
   * flags when it is cleared, so the view mentions the delay.
   */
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

// Visited flags follow the current timeline (Chapter Select rewinds them), but
// Chapter Select only exists after the ending, so a cleared game has reached
// every chapter.
export function progress(isSet: FlagTest): Progress {
  const gameCleared = isGameCleared(isSet);
  const visited = (n: number): boolean => isSet(PROGRESS_FLAGS.chapterVisitedFirst + n - 1);
  const reached = CHAPTER_NUMBERS.filter((n) => gameCleared || visited(n));
  return { gameCleared, reached, current: startedChapter(isSet) };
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

function evaluateChoice(entry: ChoiceEntry, isSet: FlagTest): ChoiceEntryReport | null {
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

function evaluateTask(entry: TaskEntry, isSet: FlagTest): TaskEntryReport | null {
  const offered = [...entry.offeredWhen, ...entry.doneWhen].some(isSet);
  return offered
    ? { kind: "task", id: entry.id, category: entry.category, title: entry.title, note: entry.note, status: taskStatus(entry, isSet), reached: true }
    : null;
}

/** The entry as the player has seen it, or null if not reached. */
export function evaluateEntry(entry: Entry, isSet: FlagTest): EntryReport | null {
  return entry.kind === "choice" ? evaluateChoice(entry, isSet) : evaluateTask(entry, isSet);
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
export function chapter14Visitor(isSet: FlagTest): YourVisitor {
  const { tifaJobs, aerithJobs, routeRecord } = CHAPTER_14_VISITOR;
  const state = { tifa: tifaJobs.filter(isSet).length, aerith: aerithJobs.filter(isSet).length, first: firstChecked(isSet) };
  const { index, rule } = matchingRule(state);
  const route = routeRecord.find(({ flag }) => isSet(flag))?.visitor ?? null;
  return { ...state, rule: index, visitor: rule.visitor, route };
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
  const chapterSelect = yours !== null && gameCleared;
  return { rules: VISITOR_RULES, yours, chapterSelect, plans: chapterSelect ? planAll(yours) : null };
}

// Spoiler view of an entry the save hasn't reached: every answer, none marked.
function notReachedEntry(entry: Entry): EntryReport {
  const shared = { id: entry.id, category: entry.category, title: entry.title, note: entry.note, reached: false };
  return entry.kind === "choice"
    ? { kind: entry.kind, ...shared, multiple: Boolean(entry.multiple), answers: entry.answers.map(({ label }) => ({ label, chosen: false })) }
    : { kind: entry.kind, ...shared, status: "notReached" };
}

// The spoiler gate for one entry: as the save has it when its chapter and
// scene are reached, unmarked when showAll, otherwise left out (null).
function gatedEntry(entry: Entry, isSet: FlagTest, { reached, showAll }: Gate): EntryReport | null {
  const seen = reached ? evaluateEntry(entry, isSet) : null;
  return seen ?? (showAll ? notReachedEntry(entry) : null);
}

function groupByCategory(entries: readonly EntryReport[]): CategoryGroup[] {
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
  const entryReport = (entry: Entry, gate: Gate): EntryReport[] => {
    const shown = gatedEntry(entry, isSet, gate);
    if (!shown) return [];
    return [entry.kind === "choice" && entry.explain ? { ...shown, explain } : shown];
  };
  const chapterReport = (chapter: Chapter): ChapterReport => {
    const gate = { reached: reached.includes(chapter.number), showAll };
    const entries = chapter.entries.flatMap((entry) => entryReport(entry, gate));
    return { number: chapter.number, title: chapter.title, reached: gate.reached, categories: groupByCategory(entries) };
  };
  // An unreached chapter without showAll gates every entry out, so it drops here (rule 1).
  const chapters = CHAPTERS
    .map(chapterReport)
    .filter((chapter) => chapter.categories.length > 0);
  return { fromSave, showAll, gameCleared, inProgressChapter: current, chapters };
}

export function buildChoiceReport(save: SlotSave, options?: ReportOptions): ChoiceReport {
  return reportFromFlags(storyFlags(save), options);
}

/** The whole map with nothing marked, for browsing without a save (spoilers). */
export function buildFullMap(): ChoiceReport {
  return reportFromFlags(() => false, { showAll: true, fromSave: false });
}
