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

// "Refined / **Sporty** / Exotic": every answer, with the player's emphasised.
// The screen-reader suffix makes the mark audible, not just visual.
function answerList(answers, multiple) {
  const mark = multiple ? " (yes)" : " (your answer)";
  const parts = answers.map(({ label, chosen }) =>
    chosen
      ? el("strong", { className: "answer is-chosen" }, [label, el("span", { className: "sr-only", text: mark })])
      : el("span", { className: "answer", text: label }));
  const separated = parts.flatMap((part, i) => (i === 0 ? [part] : [el("span", { className: "answer-sep", text: " / ", attrs: { "aria-hidden": "true" } }), part]));
  return el("p", { className: "answers" }, separated);
}

const noteNode = (note) => (note ? [el("p", { className: "text-sm text-base-content/60", text: note })] : []);

// Chapter 14 visitor: the save's counts and the game's exact rule, with the
// rule that applies to this save highlighted.
function yoursLine(yours, reached) {
  const first = yours.aerithFirst ? "Aerith" : yours.tifaFirst ? "Tifa" : "nobody yet";
  return el("p", { className: "explain-yours" }, [
    el("span", { className: "font-medium", text: reached ? "Your save: " : "Your save so far: " }),
    `Tifa's odd jobs cleared (Chapter 3): ${yours.tifa} · Aerith's odd jobs cleared (Chapter 8): ${yours.aerith} · checked on first in Chapter 10: ${first} → `,
    el("strong", { text: yours.visitor }),
  ]);
}

function explainNode(explain, reached) {
  if (!explain) return [];
  const matched = explain.yours?.rule ?? -1;
  return [el("div", { className: "explain" }, [
    ...(explain.yours ? [yoursLine(explain.yours, reached)] : []),
    el("details", { className: "guide" }, [
      el("summary", { className: "cursor-pointer select-none text-sm font-medium text-primary", text: "How the game decides" }),
      el("p", { className: "mt-1 text-sm text-base-content/70", text: "No hidden points: the game counts the odd jobs you cleared for Tifa (Chapter 3) and for Aerith (Chapter 8), then takes the first rule that matches." }),
      el("ol", { className: "explain-rules" }, explain.rules.map((rule, i) =>
        el("li", { className: i === matched ? "is-match" : "" }, [
          el("span", { text: rule.text }), el("span", { className: "explain-arrow", text: ` → ${rule.visitor}` }),
          ...(i === matched ? [el("span", { className: "sr-only", text: " (applies to your save)" })] : []),
        ]))),
      el("p", { className: "mt-1 text-xs text-base-content/60", text: "Read from the game's own rule tables. Other answers (the flowers, the drink, Wall Market) don't count." }),
    ]),
  ])];
}

function choiceTitle(entry) {
  return entry.reached
    ? el("p", { className: "font-medium", text: entry.title })
    : el("p", { className: "flex items-baseline justify-between gap-3 font-medium" }, [el("span", { text: entry.title }), notReachedBadge()]);
}

function choiceItem(entry) {
  return el("li", { className: `entry ${entry.reached ? "" : "is-unreached"}` }, [choiceTitle(entry), answerList(entry.answers, entry.multiple), ...noteNode(entry.note), ...explainNode(entry.explain, entry.reached)]);
}

function taskItem(entry) {
  const badge = TASK_BADGES[entry.status];
  return el("li", { className: `entry flex-row items-center justify-between gap-3 ${entry.reached ? "" : "is-unreached"}` }, [
    el("span", { text: entry.title }),
    el("span", { className: badge.className, text: badge.text }),
  ]);
}

const ITEM_BUILDERS = { choice: choiceItem, task: taskItem };

function categoryBlock(group) {
  return el("section", { className: "flex flex-col gap-2" }, [
    el("h3", { className: "text-sm font-medium uppercase tracking-wide text-primary", text: group.label }),
    el("ul", { className: "flex flex-col gap-2" }, group.entries.map((entry) => ITEM_BUILDERS[entry.kind](entry))),
  ]);
}

// Chapters start collapsed so the loaded report fits one screen.
function chapterCard(chapter) {
  return el("details", { className: "chapter" }, [
    el("summary", { className: "chapter-summary" }, [
      el("span", { className: "text-base-content/60", text: `Chapter ${chapter.number}` }),
      el("span", { className: "font-medium", text: chapter.title }),
      ...(chapter.reached ? [] : [notReachedBadge()]),
    ]),
    el("div", { className: "flex flex-col gap-4 px-5 pb-5" }, chapter.categories.map(categoryBlock)),
  ]);
}

// ---- Timeline layout: one spine down the page, a node per chapter, and each
// choice drawn as a fork whose taken branch is lit. Chapters fold on click.

function fork(entry) {
  const mark = entry.multiple ? " (yes)" : " (your answer)";
  return el("div", { className: "fork", attrs: { role: "list" } }, entry.answers.map(({ label, chosen }) =>
    el("span", { className: `branch ${chosen ? "is-taken" : ""}`, attrs: { role: "listitem" } },
      chosen ? [label, el("span", { className: "sr-only", text: mark })] : [label])));
}

function timelineChoice(entry) {
  return el("li", { className: `step step-choice ${entry.reached ? "" : "is-unreached"}` }, [
    choiceTitle(entry), fork(entry), ...noteNode(entry.note), ...explainNode(entry.explain, entry.reached),
  ]);
}

function timelineTasks(group) {
  return el("li", { className: "step step-tasks" }, [
    el("p", { className: "text-xs font-medium uppercase tracking-wide text-primary", text: group.label }),
    el("ul", { className: "flex flex-wrap gap-1.5" }, group.entries.map((entry) => {
      const badge = TASK_BADGES[entry.status];
      return el("li", { className: `task-chip is-${entry.status}`, attrs: { title: badge.text } }, [
        el("span", { text: entry.title }), el("span", { className: "task-chip-status", text: badge.text }),
      ]);
    })),
  ]);
}

// Choices are steps of their own; a category's tasks share one step.
const timelineSteps = (chapter) => chapter.categories.flatMap((group) =>
  group.entries[0].kind === "choice" ? group.entries.map(timelineChoice) : [timelineTasks(group)]);

function timelineChapter(chapter) {
  return el("li", { className: `milestone ${chapter.reached ? "" : "is-unreached"}` }, [
    el("details", { className: "milestone-body", attrs: { open: "" } }, [
      el("summary", { className: "milestone-head" }, [
        el("span", { className: "milestone-dot", attrs: { "aria-hidden": "true" }, text: String(chapter.number) }),
        el("span", { className: "flex flex-wrap items-baseline gap-x-3" }, [
          el("span", { className: "text-base-content/60", text: `Chapter ${chapter.number}` }),
          el("span", { className: "font-medium", text: chapter.title }),
          ...(chapter.reached ? [] : [notReachedBadge()]),
        ]),
      ]),
      el("ol", { className: "steps-list" }, timelineSteps(chapter)),
    ]),
  ]);
}

const timeline = (chapters) => el("ol", { className: "timeline-flow" }, chapters.map(timelineChapter));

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
