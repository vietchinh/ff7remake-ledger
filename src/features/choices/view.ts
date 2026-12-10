// Builds DOM nodes from report values. Returns nodes; never touches the live page.
import { el, type Child } from "../../core/dom.ts";
import type { MarkedAnswer, CategoryGroup, ChapterReport, ChoiceReport, ChoiceEntryReport, EntryReport, Explanation, Extent, RuleText, TaskStatus, TaskEntryReport, YourVisitor } from "./report.ts";
import { JOB_COUNT, type Plan, type Step } from "./planner.ts";

/** The two layouts; the page labels "dropdowns" as "List". */
export type Layout = "dropdowns" | "timeline";

export interface RenderOptions {
  readonly layout?: Layout;
}

interface Badge {
  readonly text: string;
  readonly className: string;
}

const TASK_BADGES: Readonly<Record<TaskStatus, Badge>> = {
  done: { text: "Done", className: "badge badge-success badge-soft" },
  missed: { text: "Missed", className: "badge badge-warning badge-soft" },
  open: { text: "Not finished", className: "badge badge-ghost" },
  notReached: { text: "Not reached", className: "badge badge-ghost badge-outline" },
};

const notReachedBadge = (): HTMLElement => el("span", { className: "badge badge-ghost badge-outline badge-sm shrink-0", text: "Not reached" });

// daisyUI collapse with its chevron after a compact, inline title.
const inlineDisclosure = (className: string): string => `collapse collapse-arrow overflow-visible rounded-none ${className}`;
const INLINE_TITLE = "collapse-title flex w-fit items-center p-0 pe-10 select-none";

// A small fold inside an entry: a coloured title, and its content when opened.
const disclosure = (className: string, title: string, content: readonly Child[]): HTMLElement =>
  el("details", { className: inlineDisclosure(className) }, [
    el("summary", { className: `${INLINE_TITLE} min-h-11 text-sm font-medium text-primary`, text: title }),
    el("div", { className: "collapse-content flex flex-col gap-1 px-0" }, content),
  ]);

// Screen-reader suffix on the player's answer, so the mark is audible, not just visual.
const yourMark = (multiple: boolean): HTMLElement => el("span", { className: "sr-only", text: multiple ? " (yes)" : " (your answer)" });

// "Refined / **Sporty** / Exotic": every answer, with the player's emphasised.
function answerList(answers: readonly MarkedAnswer[], multiple: boolean): HTMLElement {
  const parts = answers.map(({ label, chosen }) =>
    chosen
      ? el("strong", { className: "font-semibold text-primary" }, [label, yourMark(multiple)])
      : el("span", { text: label }));
  const separated = parts.flatMap((part, index) => (index === 0 ? [part] : [el("span", { text: " / ", attrs: { "aria-hidden": "true" } }), part]));
  return el("p", { className: "text-base-content/70" }, separated);
}

const noteNode = (note: string | undefined): HTMLElement[] => (note ? [el("p", { className: "text-sm text-base-content/70", text: note })] : []);

// ---- Chapter 14 visitor explanation: the save's counts and the game's exact
// rule, with the rule that applies to this save highlighted. Once Chapter
// Select is open the counts are what a replay of Chapter 14 would use (replays
// of Chapters 3, 8 and 10 replace their records).

function yoursLabel(chapterSelect: boolean, seen: boolean): string {
  if (chapterSelect) return "If you play Chapter 14 now: ";
  return seen ? "Your save: " : "Your save so far: ";
}

const FIRST_NAMES = { aerith: "Aerith", tifa: "Tifa" } as const;

interface YoursContext {
  readonly seen: boolean;
  readonly chapterSelect: boolean;
}

function yoursLine(yours: YourVisitor, { seen, chapterSelect }: YoursContext): HTMLElement {
  const first = yours.first === null ? "nobody yet" : FIRST_NAMES[yours.first];
  return el("p", { className: "rounded-lg bg-secondary px-3 py-1.5 text-sm text-secondary-content" }, [
    el("span", { className: "font-medium", text: yoursLabel(chapterSelect, seen) }),
    el("strong", { text: yours.visitor }),
    ` (Tifa's odd jobs cleared in Chapter 3: ${yours.tifa} · Aerith's odd jobs cleared in Chapter 8: ${yours.aerith} · checked on first in Chapter 10: ${first})`,
  ]);
}

// The game's own route record, as a check on the rule. It's refreshed as the
// counts change; if it hasn't caught up yet, say so without overclaiming.
function routeLine(yours: YourVisitor): HTMLElement[] {
  if (!yours.route) return [];
  return [el("p", {
    className: "mt-1 text-sm text-base-content/70",
    text: yours.route === yours.visitor
      ? `The game's own route record agrees: ${yours.route}.`
      : `The game's own route record still says ${yours.route}. It's refreshed as you play on, so it should catch up with the counts before Chapter 14.`,
  })];
}

// "at most 2", "at least 3", "exactly 6": how many odd jobs to clear in a replay.
function jobRange({ min, max }: { readonly min: number; readonly max: number }): string {
  if (min === max) return min === 0 ? "none" : (min === JOB_COUNT ? "every one" : `exactly ${min}`);
  if (min === 0) return `at most ${max}`;
  return max === JOB_COUNT ? `at least ${min}` : `${min} to ${max}`;
}

const stepText = (step: Step): string =>
  step.kind === "jobs"
    ? `replay Chapter ${step.chapter} and clear ${jobRange(step)} of ${step.who}'s odd jobs`
    : `replay Chapter ${step.chapter} and check on ${step.who} first in the sewers`;

const optionText = (steps: readonly Step[]): string => `${steps.map(stepText).join(", then ")}, then play Chapter 14.`;

function planItem(plan: Plan): HTMLElement {
  const [firstOption = [], ...others] = plan.options;
  return el("li", {}, [
    el("span", { className: "font-medium text-base-content", text: `${plan.visitor}: ` }),
    optionText(firstOption).replace(/^r/, "R"),
    ...others.map((steps) => ` Or ${optionText(steps)}`),
  ]);
}

function plannerNode(plans: readonly Plan[] | null): HTMLElement[] {
  if (!plans) return [];
  return [disclosure("planner", "Plan a different visitor", [
    el("ul", { className: "flex list-disc flex-col gap-1 ps-5 text-sm text-base-content/70" }, plans.filter((plan) => !plan.already).map(planItem)),
    el("p", { className: "text-xs text-base-content/70", text: "Use Chapter Select. A replay replaces that chapter's record: only the odd jobs cleared in the replay count, and its other answers are recorded again too." }),
  ])];
}

function ruleItem(rule: RuleText, applies: boolean): HTMLElement {
  return el("li", { className: applies ? "font-semibold text-primary marker:text-primary" : "" }, [
    el("span", { text: rule.text }), el("span", { className: "whitespace-nowrap", text: ` → ${rule.visitor}` }),
    ...(applies ? [el("span", { className: "sr-only", text: " (applies to your save)" })] : []),
  ]);
}

// "How the game decides": the rules in order; `matched` is the index that applies, or -1.
function ruleGuide(rules: readonly RuleText[], matched: number): HTMLElement {
  return disclosure("guide mt-1", "How the game decides", [
    el("p", { className: "text-sm text-base-content/70", text: "No hidden points: the game counts the odd jobs you cleared for Tifa (Chapter 3) and for Aerith (Chapter 8), then takes the first rule that matches." }),
    el("ol", { className: "flex list-decimal flex-col gap-0.5 ps-5 text-sm text-base-content/70" }, rules.map((rule, index) => ruleItem(rule, index === matched))),
    el("p", { className: "text-xs text-base-content/70", text: "Read from the game's own rule tables. Other answers (the flowers, the drink, Wall Market) don't count." }),
  ]);
}

function explainNode(explain: Explanation | undefined, seen: boolean): HTMLElement[] {
  if (!explain) return [];
  const { yours } = explain;
  return [el("div", { className: "flex flex-col" }, [
    ...(yours ? [yoursLine(yours, { seen, chapterSelect: explain.chapterSelect }), ...routeLine(yours)] : []),
    ...plannerNode(explain.plans),
    ruleGuide(explain.rules, yours?.rule ?? -1),
  ])];
}

// ---- Parts both layouts share.

function choiceTitle(entry: ChoiceEntryReport): HTMLElement {
  return entry.seen
    ? el("p", { className: "font-medium", text: entry.title })
    : el("p", { className: "flex items-baseline justify-between gap-3 font-medium" }, [el("span", { text: entry.title }), notReachedBadge()]);
}

// A choice in either layout: title, its answers (as given), note and the explanation.
const choiceParts = (entry: ChoiceEntryReport, answers: HTMLElement): HTMLElement[] => [choiceTitle(entry), answers, ...noteNode(entry.note), ...explainNode(entry.explain, entry.seen)];

// "Chapter 3 · Home Sweet Slum", with a badge when no playthrough has reached it.
const chapterHeading = (chapter: ChapterReport): HTMLElement[] => [
  el("span", { className: "text-base-content/70", text: `Chapter ${chapter.number}` }),
  el("span", { className: "font-medium", text: chapter.title }),
  ...(chapter.seen ? [] : [notReachedBadge()]),
];

// A category's name: a heading in the list layout, a plain label on a timeline step.
const categoryLabel = (tag: "h3" | "p", text: string): HTMLElement => el(tag, { className: "text-sm font-medium text-primary", text });

// ---- List layout ("dropdowns"): one folding card per chapter, a daisyUI list
// per category.

// A choice whose scene wasn't played, or a task never offered: the save doesn't
// have it, so its row sits back a little. (An offered task that isn't finished
// is marked by its status badge instead.)
const isUnplayed = (entry: EntryReport): boolean => (entry.kind === "choice" ? !entry.seen : entry.status === "notReached");

// daisyUI list rows; rows the save doesn't have sit back a little.
const rowClass = (entry: EntryReport): string => `list-row items-center px-4 py-3 ${isUnplayed(entry) ? "text-base-content/70" : ""}`;

function choiceItem(entry: ChoiceEntryReport): HTMLElement {
  return el("li", { className: rowClass(entry) }, [
    el("div", { className: "list-col-grow flex flex-col gap-1" }, choiceParts(entry, answerList(entry.answers, entry.multiple))),
  ]);
}

function taskItem(entry: TaskEntryReport): HTMLElement {
  const badge = TASK_BADGES[entry.status];
  return el("li", { className: rowClass(entry) }, [
    el("span", { className: "list-col-grow", text: entry.title }),
    el("span", { className: badge.className, text: badge.text }),
  ]);
}

const listItem = (entry: EntryReport): HTMLElement => (entry.kind === "choice" ? choiceItem(entry) : taskItem(entry));

function categoryBlock(group: CategoryGroup): HTMLElement {
  return el("section", { className: "flex flex-col gap-2" }, [
    categoryLabel("h3", group.label),
    el("ul", { className: "list rounded-2xl border border-outline bg-base-100 text-base" }, group.entries.map(listItem)),
  ]);
}

// Chapters start collapsed so the loaded report fits one screen.
function chapterCard(chapter: ChapterReport): HTMLElement {
  return el("details", { className: "chapter collapse collapse-arrow border border-outline bg-base-200 open:border-primary" }, [
    el("summary", { className: "chapter-summary collapse-title flex min-h-12 flex-wrap items-baseline gap-x-3 rounded-box px-5 py-3 pe-12 select-none hover:bg-base-content/5" }, chapterHeading(chapter)),
    el("div", { className: "collapse-content flex flex-col gap-4 px-5" }, chapter.categories.map(categoryBlock)),
  ]);
}

// ---- Timeline layout: one spine down the page, a node per chapter, and each
// choice drawn as a fork whose taken branch is lit. Chapters fold on click.

// One answer as a branch of the fork; the taken one is lit.
const branch = ({ label, chosen }: MarkedAnswer, multiple: boolean): HTMLElement =>
  el("span", {
    className: chosen
      ? "branch is-taken badge badge-primary relative h-auto min-h-8 py-1 font-semibold"
      : "branch badge badge-outline relative h-auto min-h-8 border-outline py-1 text-base-content/75",
    attrs: { role: "listitem" },
  }, chosen ? [label, yourMark(multiple)] : [label]);

const fork = (entry: ChoiceEntryReport): HTMLElement =>
  el("div", { className: "fork relative flex w-fit max-w-full flex-wrap gap-x-2 gap-y-3 pt-3 @max-[30rem]:gap-y-2 @max-[30rem]:pt-0", attrs: { role: "list" } },
    entry.answers.map((answer) => branch(answer, entry.multiple)));

// One card per step on the spine, edged in the outline role; a step the save
// doesn't have has a dashed edge and no fill.
const stepClass = (unplayed: boolean): string =>
  `@container flex flex-col gap-1.5 rounded-2xl px-4 py-2.5 border border-outline ${unplayed ? "border-dashed" : "bg-base-200"}`;

const timelineChoice = (entry: ChoiceEntryReport): HTMLElement => el("li", { className: stepClass(isUnplayed(entry)) }, choiceParts(entry, fork(entry)));

function taskChip(entry: TaskEntryReport): HTMLElement {
  const badge = TASK_BADGES[entry.status];
  return el("li", { className: `badge h-auto min-h-8 gap-1.5 py-1 border-outline ${isUnplayed(entry) ? "badge-dash text-base-content/70" : ""}`, attrs: { title: badge.text } }, [
    el("span", { text: entry.title }), el("span", { className: `${badge.className} badge-sm`, text: badge.text }),
  ]);
}

function timelineTasks(label: string, tasks: readonly TaskEntryReport[]): HTMLElement {
  return el("li", { className: stepClass(false) }, [
    categoryLabel("p", label),
    el("ul", { className: "flex flex-wrap gap-1.5" }, tasks.map(taskChip)),
  ]);
}

const isChoice = (entry: EntryReport): entry is ChoiceEntryReport => entry.kind === "choice";
const isTask = (entry: EntryReport): entry is TaskEntryReport => entry.kind === "task";

// Choices are steps of their own; a category's tasks share one step. The
// catalogue never mixes choices and tasks in one category.
const timelineGroup = (group: CategoryGroup): HTMLElement[] =>
  group.entries.some(isChoice) ? group.entries.filter(isChoice).map(timelineChoice) : [timelineTasks(group.label, group.entries.filter(isTask))];

const timelineSteps = (chapter: ChapterReport): HTMLElement[] => chapter.categories.flatMap(timelineGroup);

const spine = (): HTMLElement => el("hr", { className: "w-0.5 bg-primary/70", attrs: { "aria-hidden": "true" } });

const chapterDot = (chapter: ChapterReport): HTMLElement => el("span", {
  className: `grid size-9 place-items-center rounded-full text-sm font-semibold ${chapter.seen ? "bg-primary text-primary-content" : "border-2 border-dashed border-outline bg-base-100 text-base-content/70"}`,
  attrs: { "aria-hidden": "true" },
  text: String(chapter.number),
});

// The chapter beside its dot: open by default, folds on click.
const chapterFold = (chapter: ChapterReport): HTMLElement =>
  el("details", { className: inlineDisclosure("milestone"), attrs: { open: "" } }, [
    el("summary", { className: `${INLINE_TITLE} min-h-11 flex-wrap gap-x-3` }, chapterHeading(chapter)),
    el("ol", { className: "collapse-content flex flex-col gap-2 px-0 pt-1" }, timelineSteps(chapter)),
  ]);

// daisyUI timeline row: spine in, the numbered dot, the folding chapter, spine out.
function timelineChapter(chapter: ChapterReport, index: number, chapters: readonly ChapterReport[]): HTMLElement {
  return el("li", {}, [
    ...(index > 0 ? [spine()] : []),
    el("div", { className: "timeline-middle" }, [chapterDot(chapter)]),
    el("div", { className: "timeline-end ms-3 me-0 mb-1 min-w-0 justify-self-stretch" }, [chapterFold(chapter)]),
    ...(index < chapters.length - 1 ? [spine()] : []),
  ]);
}

const LAYOUTS: Readonly<Record<Layout, (chapters: readonly ChapterReport[]) => HTMLElement>> = {
  dropdowns: (chapters) => el("div", { className: "flex flex-col gap-2" }, chapters.map(chapterCard)),
  timeline: (chapters) => el("ol", { className: "timeline timeline-vertical timeline-compact timeline-snap-icon" }, chapters.map(timelineChapter)),
};

// ---- The report: notes above the chosen layout.

const noteLine = (text: string): HTMLElement => el("p", { className: "text-sm text-base-content/70", text });

// A chapter being played (first time or a replay) is only fully recorded once
// it's finished; starting a replay also resets parts of its old record.
const inProgressNote = (chapter: ChapterReport["number"], gameCleared: boolean): HTMLElement => noteLine(gameCleared
  ? `You're playing Chapter ${chapter}. Starting a chapter again resets parts of its record, so until you finish it, it can show less than you've done.`
  : `You're in Chapter ${chapter}. Parts of your progress in it may only reach the save once you finish the chapter.`);

// After the ending, a replay replaces that chapter's record and leaves the
// others alone, so chapters can come from different playthroughs.
const replayNote = (): HTMLElement => noteLine("Each chapter shows the last time you played it, so chapters can come from different playthroughs.");

const fullMapNote = (fromSave: boolean): HTMLElement => noteLine(`Showing every choice in the map. ${fromSave
  ? "Ones your save hasn't reached are marked “Not reached”."
  : "Load a save to mark your answers."}`);

const withMissedNote = (): HTMLElement => noteLine("Also showing what you haven't reached or finished in these chapters, marked.");

const EXTENT_NOTES: Readonly<Record<Extent, (fromSave: boolean) => HTMLElement[]>> = {
  seen: () => [],
  withMissed: () => [withMissedNote()],
  everything: (fromSave) => [fullMapNote(fromSave)],
};

const emptyNote = (): HTMLElement => el("p", { className: "text-base-content/70", text: "Nothing to show yet. Play on, save, and load the new save." });

/** The choice map; the file name and save time are the page shell's. */
export function renderReport(report: ChoiceReport, { layout = "dropdowns" }: RenderOptions = {}): HTMLElement[] {
  const body = [report.chapters.length > 0 ? LAYOUTS[layout](report.chapters) : emptyNote()];
  const notes = [
    ...EXTENT_NOTES[report.extent](report.fromSave),
    ...(report.inProgressChapter ? [inProgressNote(report.inProgressChapter, report.gameCleared)] : []),
    ...(report.gameCleared && report.chapters.length > 0 ? [replayNote()] : []),
  ];
  return [...notes, ...body];
}

/** Shown without a save unless the reader chose to see everything: nothing from the map, not even its size. */
export const renderEmptyState = (): HTMLElement[] =>
  [noteLine("Load a save to see your choices chapter by chapter. Only scenes you've reached are shown, unless you choose to see everything.")];
