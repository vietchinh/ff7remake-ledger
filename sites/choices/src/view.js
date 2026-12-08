// Builds DOM nodes from report values. Returns nodes; never touches the live page.

export function el(tag, { className, text, attrs } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  Object.entries(attrs ?? {}).forEach(([name, value]) => node.setAttribute(name, value));
  node.append(...children);
  return node;
}

const TASK_BADGES = {
  done: { text: "Done", className: "badge badge-success badge-soft" },
  missed: { text: "Missed", className: "badge badge-warning badge-soft" },
  open: { text: "Not finished", className: "badge badge-ghost" },
  notReached: { text: "Not reached", className: "badge badge-ghost badge-outline" },
};

const notReachedBadge = () => el("span", { className: "badge badge-ghost badge-outline badge-sm shrink-0", text: "Not reached" });

// daisyUI collapse with its chevron after a compact, inline title.
const inlineDisclosure = (className) => `collapse collapse-arrow overflow-visible rounded-none ${className}`;
const INLINE_TITLE = "collapse-title flex w-fit items-center p-0 pe-10 select-none";

// "Refined / **Sporty** / Exotic": every answer, with the player's emphasised.
// The screen-reader suffix makes the mark audible, not just visual.
function answerList(answers, multiple) {
  const mark = multiple ? " (yes)" : " (your answer)";
  const parts = answers.map(({ label, chosen }) =>
    chosen
      ? el("strong", { className: "font-semibold text-primary" }, [label, el("span", { className: "sr-only", text: mark })])
      : el("span", { text: label }));
  const separated = parts.flatMap((part, i) => (i === 0 ? [part] : [el("span", { text: " / ", attrs: { "aria-hidden": "true" } }), part]));
  return el("p", { className: "text-base-content/70" }, separated);
}

const noteNode = (note) => (note ? [el("p", { className: "text-sm text-base-content/60", text: note })] : []);

// Chapter 14 visitor: the save's counts and the game's exact rule, with the
// rule that applies to this save highlighted.
function yoursLine(yours, reached) {
  const first = yours.aerithFirst ? "Aerith" : yours.tifaFirst ? "Tifa" : "nobody yet";
  return el("p", { className: "rounded-lg bg-secondary px-3 py-1.5 text-sm text-secondary-content" }, [
    el("span", { className: "font-medium", text: reached ? "Your save: " : "Your save so far: " }),
    `Tifa's odd jobs cleared (Chapter 3): ${yours.tifa} · Aerith's odd jobs cleared (Chapter 8): ${yours.aerith} · checked on first in Chapter 10: ${first} → `,
    el("strong", { text: yours.visitor }),
  ]);
}

function explainNode(explain, reached) {
  if (!explain) return [];
  const matched = explain.yours?.rule ?? -1;
  return [el("div", { className: "flex flex-col" }, [
    ...(explain.yours ? [yoursLine(explain.yours, reached)] : []),
    el("details", { className: inlineDisclosure("guide mt-1") }, [
      el("summary", { className: `${INLINE_TITLE} min-h-11 text-sm font-medium text-primary`, text: "How the game decides" }),
      el("div", { className: "collapse-content flex flex-col gap-1 px-0" }, [
        el("p", { className: "text-sm text-base-content/70", text: "No hidden points: the game counts the odd jobs you cleared for Tifa (Chapter 3) and for Aerith (Chapter 8), then takes the first rule that matches." }),
        el("ol", { className: "flex list-decimal flex-col gap-0.5 ps-5 text-sm text-base-content/70" }, explain.rules.map((rule, i) =>
          el("li", { className: i === matched ? "font-semibold text-primary marker:text-primary" : "" }, [
            el("span", { text: rule.text }), el("span", { className: "whitespace-nowrap", text: ` → ${rule.visitor}` }),
            ...(i === matched ? [el("span", { className: "sr-only", text: " (applies to your save)" })] : []),
          ]))),
        el("p", { className: "text-xs text-base-content/60", text: "Read from the game's own rule tables. Other answers (the flowers, the drink, Wall Market) don't count." }),
      ]),
    ]),
  ])];
}

function choiceTitle(entry) {
  return entry.reached
    ? el("p", { className: "font-medium", text: entry.title })
    : el("p", { className: "flex items-baseline justify-between gap-3 font-medium" }, [el("span", { text: entry.title }), notReachedBadge()]);
}

// daisyUI list rows; rows the save hasn't reached sit back a little.
const rowClass = (reached) => `list-row items-center px-4 py-3 ${reached ? "" : "text-base-content/70"}`;

function choiceItem(entry) {
  return el("li", { className: rowClass(entry.reached) }, [
    el("div", { className: "list-col-grow flex flex-col gap-1" }, [choiceTitle(entry), answerList(entry.answers, entry.multiple), ...noteNode(entry.note), ...explainNode(entry.explain, entry.reached)]),
  ]);
}

function taskItem(entry) {
  const badge = TASK_BADGES[entry.status];
  return el("li", { className: rowClass(entry.reached) }, [
    el("span", { className: "list-col-grow", text: entry.title }),
    el("span", { className: badge.className, text: badge.text }),
  ]);
}

const categoryLabel = (tag, text) => el(tag, { className: "text-sm font-medium text-primary", text });

const ITEM_BUILDERS = { choice: choiceItem, task: taskItem };

function categoryBlock(group) {
  return el("section", { className: "flex flex-col gap-2" }, [
    categoryLabel("h3", group.label),
    el("ul", { className: "list rounded-2xl bg-base-100 text-base" }, group.entries.map((entry) => ITEM_BUILDERS[entry.kind](entry))),
  ]);
}

// Chapters start collapsed so the loaded report fits one screen.
function chapterCard(chapter) {
  return el("details", { className: "chapter collapse collapse-arrow bg-base-200" }, [
    el("summary", { className: "chapter-summary collapse-title flex min-h-12 flex-wrap items-baseline gap-x-3 rounded-box px-5 py-3 pe-12 select-none hover:bg-base-content/5" }, [
      el("span", { className: "text-base-content/60", text: `Chapter ${chapter.number}` }),
      el("span", { className: "font-medium", text: chapter.title }),
      ...(chapter.reached ? [] : [notReachedBadge()]),
    ]),
    el("div", { className: "collapse-content flex flex-col gap-4 px-5" }, chapter.categories.map(categoryBlock)),
  ]);
}

// ---- Timeline layout: one spine down the page, a node per chapter, and each
// choice drawn as a fork whose taken branch is lit. Chapters fold on click.

function fork(entry) {
  const mark = entry.multiple ? " (yes)" : " (your answer)";
  return el("div", { className: "fork relative flex w-fit max-w-full flex-wrap gap-x-2 gap-y-3 pt-3 @max-[30rem]:gap-y-2 @max-[30rem]:pt-0", attrs: { role: "list" } }, entry.answers.map(({ label, chosen }) =>
    el("span", {
      className: chosen
        ? "branch is-taken badge badge-primary relative h-auto min-h-8 py-1 font-semibold"
        : "branch badge badge-outline relative h-auto min-h-8 border-outline py-1 text-base-content/75",
      attrs: { role: "listitem" },
    }, chosen ? [label, el("span", { className: "sr-only", text: mark })] : [label])));
}

// One card per step on the spine; a step the save hasn't reached is only outlined.
const stepClass = (reached) =>
  `@container flex flex-col gap-1.5 rounded-2xl px-4 py-2.5 ${reached ? "bg-base-200" : "border border-dashed border-outline"}`;

function timelineChoice(entry) {
  return el("li", { className: stepClass(entry.reached) }, [
    choiceTitle(entry), fork(entry), ...noteNode(entry.note), ...explainNode(entry.explain, entry.reached),
  ]);
}

const taskChip = (entry) => {
  const badge = TASK_BADGES[entry.status];
  const reached = entry.status !== "notReached";
  return el("li", { className: `badge h-auto min-h-8 gap-1.5 py-1 ${reached ? "border-base-100" : "badge-dash border-outline text-base-content/70"}`, attrs: { title: badge.text } }, [
    el("span", { text: entry.title }), el("span", { className: `${badge.className} badge-sm`, text: badge.text }),
  ]);
};

function timelineTasks(group) {
  return el("li", { className: stepClass(true) }, [
    categoryLabel("p", group.label),
    el("ul", { className: "flex flex-wrap gap-1.5" }, group.entries.map(taskChip)),
  ]);
}

// Choices are steps of their own; a category's tasks share one step.
const timelineSteps = (chapter) => chapter.categories.flatMap((group) =>
  group.entries[0].kind === "choice" ? group.entries.map(timelineChoice) : [timelineTasks(group)]);

const spine = () => el("hr", { className: "w-0.5 bg-primary/45", attrs: { "aria-hidden": "true" } });

const chapterDot = (chapter) => el("span", {
  className: `grid size-9 place-items-center rounded-full text-sm font-semibold ${chapter.reached ? "bg-primary text-primary-content" : "border-2 border-dashed border-outline bg-base-100 text-base-content/70"}`,
  attrs: { "aria-hidden": "true" },
  text: String(chapter.number),
});

// daisyUI timeline row: spine in, the numbered dot, the folding chapter, spine out.
function timelineChapter(chapter, index, chapters) {
  return el("li", {}, [
    ...(index > 0 ? [spine()] : []),
    el("div", { className: "timeline-middle" }, [chapterDot(chapter)]),
    el("div", { className: "timeline-end ms-3 me-0 mb-1 min-w-0 justify-self-stretch" }, [
      el("details", { className: inlineDisclosure("milestone"), attrs: { open: "" } }, [
        el("summary", { className: `${INLINE_TITLE} min-h-11 flex-wrap gap-x-3` }, [
          el("span", { className: "text-base-content/60", text: `Chapter ${chapter.number}` }),
          el("span", { className: "font-medium", text: chapter.title }),
          ...(chapter.reached ? [] : [notReachedBadge()]),
        ]),
        el("ol", { className: "collapse-content flex flex-col gap-2 px-0 pt-1" }, timelineSteps(chapter)),
      ]),
    ]),
    ...(index < chapters.length - 1 ? [spine()] : []),
  ]);
}

const timeline = (chapters) => el("ol", { className: "timeline timeline-vertical timeline-compact timeline-snap-icon" }, chapters.map(timelineChapter));

const LAYOUTS = {
  dropdowns: (chapters) => el("div", { className: "flex flex-col gap-2" }, chapters.map(chapterCard)),
  timeline,
};

function summaryLine(file) {
  return el("p", { className: "text-sm text-base-content/70" }, [
    el("span", { className: "font-medium text-base-content", text: file.name }),
    ` · saved ${file.modifiedText}`,
  ]);
}

function inProgressNote(chapter) {
  return el("p", {
    className: "text-sm text-base-content/70",
    text: `You're in Chapter ${chapter}. Parts of your progress in it may only reach the save once you finish the chapter.`,
  });
}

// After the ending, chapters can be replayed; the save keeps one answer each.
const replayNote = () =>
  el("p", { className: "text-sm text-base-content/70", text: "If you've replayed a chapter, each answer shown is the latest one recorded in the save." });

const fullMapNote = (fromSave) =>
  el("p", {
    className: "text-sm text-base-content/70",
    text: fromSave
      ? "Showing every choice in the map. Ones your save hasn't reached are marked “Not reached”."
      : "Showing every choice in the map. Load a save to mark your answers.",
  });

const emptyNote = () => el("p", { className: "text-base-content/70", text: "Nothing to show yet. Play on, save, and load the new save." });

/**
 * @param file {{name: string, modifiedText: string} | null} null when no save is loaded
 * @param {{layout?: "dropdowns" | "timeline"}} [options]
 * @returns {Node[]}
 */
export function renderReport(report, file, { layout = "dropdowns" } = {}) {
  const body = report.chapters.length > 0 ? [LAYOUTS[layout](report.chapters)] : [emptyNote()];
  const notes = [
    ...(report.showAll ? [fullMapNote(report.fromSave)] : []),
    ...(report.inProgressChapter ? [inProgressNote(report.inProgressChapter)] : []),
    ...(report.gameCleared && report.chapters.length > 0 ? [replayNote()] : []),
  ];
  return [...(file ? [summaryLine(file)] : []), ...notes, ...body];
}
