// Builds DOM nodes from report values. Returns nodes; never touches the live
// page. The mosaic's own listeners change only the mosaic's nodes.
import { el, icon, type Child, type IconName } from "../../core/dom.ts";
import type { MarkedAnswer, CategoryGroup, ChapterReport, ChoiceReport, ChoiceEntryReport, EntryReport, Explanation, Extent, RuleText, TaskStatus, TaskEntryReport, YourVisitor } from "./report.ts";
import { MOSAIC_GRID_CLASS, neighbourIndex, nextOpen, TILE_ORDER_CLASSES, tileOrderClasses } from "./mosaic.ts";
import { JOB_COUNT, type Plan, type Step } from "./planner.ts";

/** The two layouts. */
export type Layout = "mosaic" | "timeline";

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

// A category's name: a heading in a mosaic panel, a plain label on a timeline step.
const categoryLabel = (tag: "h3" | "p", text: string): HTMLElement => el(tag, { className: "text-sm font-medium text-primary", text });

// ---- Entries as daisyUI list rows, as a mosaic panel shows them.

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

// The category holding the night visit takes the panel's full width for its explanation.
const hasExplanation = (group: CategoryGroup): boolean => group.entries.some((entry) => entry.explain !== undefined);

function categoryBlock(group: CategoryGroup): HTMLElement {
  return el("section", { className: `flex flex-col gap-2 ${hasExplanation(group) ? "md:col-span-2" : ""}` }, [
    categoryLabel("h3", group.label),
    el("ul", { className: "list rounded-2xl border border-outline bg-base-100 text-base" }, group.entries.map(listItem)),
  ]);
}

const isChoice = (entry: EntryReport): entry is ChoiceEntryReport => entry.kind === "choice";
const isTask = (entry: EntryReport): entry is TaskEntryReport => entry.kind === "task";

// ---- Mosaic layout: one tile per chapter, a cell per entry, and the chapter's
// entries in a panel that opens in the row under its tile (mosaic.ts).

/** What a cell shows: a choice made or a scene not played, else the task's status. */
type CellKind = "chosen" | "unplayed" | TaskStatus;

interface Cell {
  readonly label: string;
  readonly icon: IconName;
  readonly className: string;
}

// Each kind has its own icon and shape, so colour is never the only cue; the
// legend names them.
const CELLS: Readonly<Record<CellKind, Cell>> = {
  chosen: { label: "Choice made", icon: "diamond", className: "rounded-md bg-primary text-primary-content" },
  unplayed: { label: "Scene not played", icon: "pending", className: "rounded-full border border-dashed border-outline text-base-content/70" },
  done: { label: "Done", icon: "check", className: "rounded-md border border-success bg-success/10 text-success" },
  missed: { label: "Missed", icon: "close", className: "rounded-md border border-warning bg-warning/10 text-warning" },
  open: { label: "Not finished", icon: "half", className: "rounded-md border border-outline text-base-content" },
  notReached: { label: "Not reached", icon: "pending", className: "rounded-md border border-dashed border-outline text-base-content/70" },
};

const CELL_ORDER: readonly CellKind[] = ["chosen", "unplayed", "done", "missed", "open", "notReached"];

const cellKind = (entry: EntryReport): CellKind => (entry.kind === "choice" ? (entry.seen ? "chosen" : "unplayed") : entry.status);

const chapterEntries = (chapter: ChapterReport): EntryReport[] => chapter.categories.flatMap((group) => group.entries);

const entryName = (entry: EntryReport): string => (entry.kind === "choice" ? entry.shortTitle : entry.title);

const cellBox = (kind: CellKind, size: string): HTMLElement =>
  el("span", { className: `grid shrink-0 place-items-center ${size} ${CELLS[kind].className}`, attrs: { "aria-hidden": "true" } }, [icon(CELLS[kind].icon, "size-3.5")]);

// One entry's cell; its name and status are its tooltip and its screen-reader text.
function entryCell(entry: EntryReport): HTMLElement {
  const kind = cellKind(entry);
  const text = `${entryName(entry)}: ${entry.kind === "choice" && entry.seen ? "chosen" : CELLS[kind].label}`;
  return el("li", { className: "flex", attrs: { title: text } }, [cellBox(kind, "size-5 sm:size-6"), el("span", { className: "sr-only", text: `${text}.` })]);
}

// The legend names only the kinds these chapters show, so it hints at nothing else.
function cellLegend(chapters: readonly ChapterReport[]): HTMLElement {
  const shown = new Set(chapters.flatMap(chapterEntries).map(cellKind));
  return el("ul", { className: "flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-base-content/80", attrs: { "aria-label": "Key" } },
    CELL_ORDER.filter((kind) => shown.has(kind)).map((kind) =>
      el("li", { className: "flex items-center gap-1.5" }, [cellBox(kind, "size-5"), CELLS[kind].label])));
}

// "Bomb timer: 20 minutes", for each choice made; phones show only the answer.
const pickLine = (entry: ChoiceEntryReport): HTMLElement =>
  el("span", { className: "line-clamp-2 text-xs font-medium break-words sm:text-sm" }, [
    el("span", { className: "hidden font-normal sm:inline", text: `${entry.shortTitle}: ` }),
    entry.answers.filter((answer) => answer.chosen).map((answer) => answer.label).join(" + "),
  ]);

const madeChoices = (chapter: ChapterReport): ChoiceEntryReport[] => chapterEntries(chapter).filter(isChoice).filter((entry) => entry.seen);

// Once Chapter Select is open, who would visit if Chapter 14 were played now.
const visitorPill = (chapter: ChapterReport): HTMLElement[] =>
  chapterEntries(chapter).flatMap(({ explain }) => (explain?.chapterSelect && explain.yours
    ? [el("span", { className: "mt-1 rounded-full border border-outline bg-base-100 px-2 py-0.5 text-xs text-base-content" }, [
        el("span", { className: "sm:hidden", text: "Now: " }), el("span", { className: "hidden sm:inline", text: "If played now: " }), explain.yours.visitor,
      ])]
    : []));

const TILE_CLASS = "flex min-h-32 min-w-0 cursor-pointer flex-col items-start gap-1 rounded-xl border border-outline p-2.5 text-start transition-colors hover:border-primary motion-reduce:transition-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary aria-expanded:border-primary aria-expanded:bg-secondary aria-expanded:text-secondary-content sm:min-h-36 sm:rounded-2xl sm:p-3";

// A chapter no playthrough has reached has a dashed edge and no fill, as on the timeline.
const tileClass = (chapter: ChapterReport): string => `${TILE_CLASS} ${chapter.seen ? "bg-base-200" : "border-dashed bg-base-100"}`;

const panelId = (chapter: ChapterReport): string => `choices-chapter-${chapter.number}`;

function chapterTile(chapter: ChapterReport): HTMLButtonElement {
  return el("button", { className: tileClass(chapter), attrs: { type: "button", "aria-expanded": "false", "aria-controls": panelId(chapter), tabindex: "-1" } }, [
    el("span", { className: "text-2xl leading-none font-bold tracking-tight text-primary sm:text-3xl", text: String(chapter.number).padStart(2, "0"), attrs: { "aria-hidden": "true" } }),
    el("span", { className: "sr-only", text: `Chapter ${chapter.number}: ` }),
    el("span", { className: "text-xs leading-snug font-semibold sm:text-sm", text: chapter.title }),
    ...(chapter.seen ? [] : [el("span", { className: "text-xs text-base-content/70", text: "Not reached" })]),
    el("span", { className: "flex w-full flex-col pt-1" }, madeChoices(chapter).map(pickLine)),
    ...visitorPill(chapter),
    el("ul", { className: "mt-auto flex flex-wrap gap-1 pt-1" }, chapterEntries(chapter).map(entryCell)),
  ]);
}

const closeButton = (chapter: ChapterReport): HTMLButtonElement =>
  el("button", { className: "btn btn-circle btn-ghost btn-sm border-outline", attrs: { type: "button", "aria-label": `Close Chapter ${chapter.number}`, title: "Close" } }, [icon("close", "size-5")]);

// The chapter's entries, as daisyUI lists by category; hidden until its tile opens it.
function chapterPanel(chapter: ChapterReport, close: HTMLButtonElement): HTMLElement {
  return el("section", { className: "order-1 col-span-full flex flex-col gap-4 rounded-box border border-primary bg-base-200 p-4 sm:p-5", attrs: { id: panelId(chapter), "aria-label": `Chapter ${chapter.number}`, hidden: "" } }, [
    el("div", { className: "flex items-center justify-between gap-3" }, [
      el("h2", { className: "flex flex-wrap items-baseline gap-x-3 text-lg" }, chapterHeading(chapter)),
      close,
    ]),
    el("div", { className: "grid items-start gap-4 md:grid-cols-2" }, chapter.categories.map(categoryBlock)),
  ]);
}

interface ChapterParts {
  readonly tile: HTMLButtonElement;
  readonly panel: HTMLElement;
  readonly close: HTMLButtonElement;
}

function chapterParts(chapter: ChapterReport): ChapterParts {
  const close = closeButton(chapter);
  return { tile: chapterTile(chapter), panel: chapterPanel(chapter, close), close };
}

// The grid's column count as laid out now (it changes with the screen width).
const columnCount = (grid: HTMLElement): number => getComputedStyle(grid).gridTemplateColumns.split(" ").length;

// Opens one chapter's panel (null: none): marks its tile, shows its panel and
// moves the tiles after its row below the panel.
function showPanel(chapters: readonly ChapterParts[], open: number | null): void {
  chapters.forEach(({ tile, panel }, index) => {
    tile.setAttribute("aria-expanded", String(index === open));
    tile.classList.remove(...TILE_ORDER_CLASSES);
    tile.classList.add(...tileOrderClasses(index, open));
    panel.toggleAttribute("hidden", index !== open);
  });
}

// Roving focus: only the focused tile is in the tab order, so Tab goes from it
// to its open panel.
function focusTile(chapters: readonly ChapterParts[], target: number): void {
  chapters.forEach(({ tile }, index) => { tile.setAttribute("tabindex", index === target ? "0" : "-1"); });
  chapters[target]?.tile.focus();
}

// Tap a tile to open or close its panel; arrow keys, Home and End move between
// tiles; Escape or the close button closes the panel and returns to its tile.
function wireMosaic(grid: HTMLElement, chapters: readonly ChapterParts[]): void {
  let open: number | null = null;
  const show = (next: number | null): void => {
    open = next;
    showPanel(chapters, open);
    if (open !== null) chapters[open]?.panel.scrollIntoView({ block: "nearest" });
  };
  const closeAndFocus = (index: number): void => { show(null); focusTile(chapters, index); };
  const moveFocus = (index: number, event: KeyboardEvent): void => {
    const target = neighbourIndex(index, event.key, { count: chapters.length, columns: columnCount(grid) });
    if (target === null) return;
    event.preventDefault();
    focusTile(chapters, target);
  };
  chapters.forEach(({ tile, close }, index) => {
    tile.addEventListener("click", () => { focusTile(chapters, index); show(nextOpen(open, index)); });
    tile.addEventListener("keydown", (event) => { moveFocus(index, event); });
    close.addEventListener("click", () => { closeAndFocus(index); });
  });
  grid.addEventListener("keydown", (event) => { if (open !== null && event.key === "Escape") closeAndFocus(open); });
  chapters[0]?.tile.setAttribute("tabindex", "0");
}

function mosaicLayout(chapters: readonly ChapterReport[]): HTMLElement {
  const parts = chapters.map(chapterParts);
  const grid = el("div", { className: `mosaic ${MOSAIC_GRID_CLASS}` }, [...parts.map(({ tile }) => tile), ...parts.map(({ panel }) => panel)]);
  wireMosaic(grid, parts);
  return el("div", { className: "flex flex-col gap-3" }, [cellLegend(chapters), grid]);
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
  mosaic: mosaicLayout,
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
export function renderReport(report: ChoiceReport, { layout = "mosaic" }: RenderOptions = {}): HTMLElement[] {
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
