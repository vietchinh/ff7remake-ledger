// Pure functions: a validated SlotSave and the spoiler gate in, plain report
// values out. No DOM, no I/O.
//
// Spoiler rules (the user's decisions), applied through the shared gate
// (core/spoiler-gate.ts) built for the save's current chapter:
//   1. This feature decides only whether an entry is seen: a choice once its
//      scene was played, an odd job or challenge once finished.
//   2. The gate decides what shows: under "seen" only seen entries of chapters
//      up to the current one; under "missed" also the rest of those chapters,
//      marked; under "all" every chapter.
//   3. Nothing in the report hints that more exists: no totals, no
//      placeholders. Empty categories and empty chapters are dropped.
//   4. No exceptions: the Chapter 14 night visit and its replay planner keep
//      the chapter cap too, even after the ending, so a replay of an earlier
//      chapter shows them only under "all". A save with no chapter has cap 0
//      (core/spoiler-gate.ts), so it shows neither.
//   5. Under "seen", an outcome decided off screen lists only the answer the
//      save played, with no explainer; only an on-screen menu lists them all.
//   6. Text about what an entry decides later (its explainer) shows only once
//      that consequence is reached (see consequenceShown).
import type { ChapterNumber } from "../../core/save-format.ts";
import { currentChapter, isGameCleared, storyFlags, type FlagTest, type SlotSave } from "../../core/save.ts";
import { chapterShown, clearShown, isShown, spoilerGate, type SpoilerGate } from "../../core/spoiler-gate.ts";
import {
  CATEGORIES,
  CHAPTER_14_VISITOR,
  CHAPTERS,
  type CategoryId,
  type Chapter,
  type ChoiceEntry,
  type Consequence,
  type Entry,
  type Flag,
  type TaskEntry,
  type Visitor,
} from "./catalogue.ts";
import { matchingRule, planAll, type CheckedFirst, type Plan, type VisitorState } from "./planner.ts";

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

/** "notReached": never offered (shown only with missed content). */
export type TaskStatus = "done" | "missed" | "open" | "notReached";

interface EntryReportBase {
  readonly id: string;
  readonly category: CategoryId;
  readonly title: string;
  readonly note: string | undefined;
  /** A choice whose scene was played, or a finished task. Unseen entries show only with missed content. */
  readonly seen: boolean;
  readonly explain?: Explanation;
}

export interface ChoiceEntryReport extends EntryReportBase {
  readonly kind: "choice";
  readonly shortTitle: string;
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
  readonly number: ChapterNumber;
  readonly title: string;
  /** Played in some playthrough: up to the current chapter, or any once the game is cleared. */
  readonly seen: boolean;
  readonly categories: readonly CategoryGroup[];
}

/** What the list holds beyond seen entries, for the view's note: missed ones of the shown chapters, or every chapter. */
export type Extent = "seen" | "withMissed" | "everything";

export interface ChoiceReport {
  /** False for the full map shown without a save. */
  readonly fromSave: boolean;
  readonly extent: Extent;
  readonly gameCleared: boolean;
  /**
   * The chapter being played. Many of its flags only reach the save's story
   * flags when it is cleared, so the view mentions the delay.
   */
  readonly inProgressChapter: ChapterNumber | null;
  readonly chapters: readonly ChapterReport[];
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

const scenePlayed = (entry: ChoiceEntry, isSet: FlagTest): boolean =>
  reachedWhen(entry).some(isSet) && (entry.requires ?? []).every(isSet);

function evaluateChoice(entry: ChoiceEntry, isSet: FlagTest): ChoiceEntryReport | null {
  if (!scenePlayed(entry, isSet)) return null;
  const picked = chosenAnswers(entry, isSet);
  const answers = entry.answers.map(({ label }, index) => ({ label, chosen: picked.chosen[index] ?? false }));
  const note = [entry.note, picked.note].filter(Boolean).join(" ") || undefined;
  // A single-answer question with several answer flags set is a save we don't
  // understand; leave it out rather than mark two answers as "yours".
  const ambiguous = !entry.multiple && answers.filter((answer) => answer.chosen).length > 1;
  return ambiguous
    ? null
    : { kind: "choice", id: entry.id, category: entry.category, title: entry.title, shortTitle: entry.shortTitle, note, multiple: Boolean(entry.multiple), answers, seen: true };
}

function taskStatus(entry: TaskEntry, isSet: FlagTest): TaskStatus {
  if (entry.doneWhen.some(isSet)) return "done";
  if (entry.missedWhen.some(isSet)) return "missed";
  return "open";
}

function evaluateTask(entry: TaskEntry, isSet: FlagTest): TaskEntryReport | null {
  const offered = [...entry.offeredWhen, ...entry.doneWhen].some(isSet);
  if (!offered) return null;
  const status = taskStatus(entry, isSet);
  return { kind: "task", id: entry.id, category: entry.category, title: entry.title, note: entry.note, status, seen: status === "done" };
}

/** The entry as the save has it (its `seen` says whether it counts as seen), or null when its scene wasn't played or it was never offered. */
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

/** The story flags and the gate: what every gated entry reads. */
interface GateSource {
  readonly isSet: FlagTest;
  readonly gate: SpoilerGate;
}

// While its own chapter is being played, an entry not played yet may use
// wording that names nothing the chapter hasn't shown yet ("missed" only).
const inChapterWording = (entry: Entry, chapter: ChapterNumber, gate: SpoilerGate): ChoiceEntry["inChapter"] =>
  (entry.kind === "choice" && gate.scope === "missed" && gate.lastChapter === chapter ? entry.inChapter : undefined);

// An entry the save doesn't have (scene not played, task never offered): every answer, none marked.
function unplayedEntry(entry: Entry, inChapter: ChoiceEntry["inChapter"]): EntryReport {
  const shared = { id: entry.id, category: entry.category, title: entry.title, note: inChapter?.note ?? entry.note, seen: false };
  if (entry.kind === "task") return { kind: entry.kind, ...shared, status: "notReached" };
  const labels = inChapter?.answers ?? entry.answers.map(({ label }) => label);
  return { kind: entry.kind, ...shared, shortTitle: entry.shortTitle, multiple: Boolean(entry.multiple), answers: labels.map((label) => ({ label, chosen: false })) };
}

// Under "seen", answers that were never on screen are not listed: only the played one.
const offScreenUnderSeen = (entry: Entry, gate: SpoilerGate): boolean => entry.kind === "choice" && !entry.onScreenOptions && gate.scope === "seen";

function withSeenAnswers(report: EntryReport, entry: Entry, gate: SpoilerGate): EntryReport {
  return report.kind === "choice" && offScreenUnderSeen(entry, gate) ? { ...report, answers: report.answers.filter((answer) => answer.chosen) } : report;
}

// A fallback note is about a Hard run: without a clear the gate shows only the entry's own note.
const withClearNotes = (report: EntryReport, entry: Entry, gate: SpoilerGate): EntryReport =>
  (clearShown(gate, true) ? report : { ...report, note: entry.note });

// The entry as the save has it, or unmarked; null when the gate hides it.
function gatedEntry(entry: Entry, chapter: ChapterNumber, { isSet, gate }: GateSource): EntryReport | null {
  const evaluated = evaluateEntry(entry, isSet);
  if (!isShown(gate, { chapter, seen: evaluated?.seen ?? false })) return null;
  const report = evaluated === null ? unplayedEntry(entry, inChapterWording(entry, chapter, gate)) : withClearNotes(evaluated, entry, gate);
  return withSeenAnswers(report, entry, gate);
}

/**
 * Whether text about what an entry decides later may show. Under "seen": once
 * the consequence was played (its flag) or its chapter is behind the current
 * one. Under "missed": from its chapter, and where flags mark it, once one is
 * set. Under "all": always.
 */
export function consequenceShown(gate: SpoilerGate, { chapter, flags }: Consequence, isSet: FlagTest): boolean {
  const played = flags?.some(isSet);
  return gate.scope === "seen"
    ? played === true || (gate.lastChapter ?? 0) > chapter
    : chapterShown(gate, chapter) && (gate.scope === "all" || played !== false);
}

// Whether the entry names an explainer and the gate shows it: not under "seen"
// for an outcome decided off screen, and only once its consequence is reached.
function explainShown(entry: Entry, { isSet, gate }: GateSource): boolean {
  const named = entry.kind === "choice" && entry.explain !== undefined;
  return named && !offScreenUnderSeen(entry, gate) && (entry.consequence === undefined || consequenceShown(gate, entry.consequence, isSet));
}

function groupByCategory(entries: readonly EntryReport[]): CategoryGroup[] {
  return CATEGORIES
    .map(({ id, label }) => ({ id, label, entries: entries.filter((entry) => entry.category === id) }))
    .filter((group) => group.entries.length > 0);
}

const EXTENTS = { seen: "seen", missed: "withMissed", all: "everything" } as const;

interface ReportSource {
  readonly gate: SpoilerGate;
  /** Null for the full map without a save. */
  readonly current: ChapterNumber | null;
  readonly fromSave: boolean;
}

function reportFromFlags(isSet: FlagTest, { gate, current, fromSave }: ReportSource): ChoiceReport {
  const gameCleared = isGameCleared(isSet);
  const explain = visitorExplanation(isSet, { fromSave, gameCleared });
  const source = { isSet, gate };
  const entryReport = (entry: Entry, chapter: ChapterNumber): EntryReport[] => {
    const shown = gatedEntry(entry, chapter, source);
    if (!shown) return [];
    return [explainShown(entry, source) ? { ...shown, explain } : shown];
  };
  const chapterReport = (chapter: Chapter): ChapterReport => ({
    number: chapter.number,
    title: chapter.title,
    seen: gameCleared || (current !== null && chapter.number <= current),
    categories: groupByCategory(chapter.entries.flatMap((entry) => entryReport(entry, chapter.number))),
  });
  // A chapter the gate hides gates every entry out, so it drops here.
  const chapters = CHAPTERS
    .map(chapterReport)
    .filter((chapter) => chapter.categories.length > 0);
  return { fromSave, extent: EXTENTS[gate.scope], gameCleared, inProgressChapter: current, chapters };
}

/** The save's choices, as far as the spoiler gate lets them show. */
export function buildChoiceReport(save: SlotSave, gate: SpoilerGate): ChoiceReport {
  return reportFromFlags(storyFlags(save), { gate, current: currentChapter(save), fromSave: true });
}

/** The whole map with nothing marked, for browsing without a save (spoilers). */
export function buildFullMap(): ChoiceReport {
  return reportFromFlags(() => false, { gate: spoilerGate(null, "all", false), current: null, fromSave: false });
}
