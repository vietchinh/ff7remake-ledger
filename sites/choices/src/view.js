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
};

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

function choiceItem(entry) {
  return el("li", { className: "entry" }, [el("p", { className: "font-medium", text: entry.title }), answerList(entry.answers, entry.multiple), ...noteNode(entry.note)]);
}

function taskItem(entry) {
  const badge = TASK_BADGES[entry.status];
  return el("li", { className: "entry flex-row items-center justify-between gap-3" }, [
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
    ]),
    el("div", { className: "flex flex-col gap-4 px-5 pb-5" }, chapter.categories.map(categoryBlock)),
  ]);
}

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

const emptyNote = () => el("p", { className: "text-base-content/70", text: "Nothing to show yet. Play on, save, and load the new save." });

/** @returns {Node[]} */
export function renderReport(report, file) {
  const body = report.chapters.length > 0
    ? [el("div", { className: "flex flex-col gap-2" }, report.chapters.map(chapterCard))]
    : [emptyNote()];
  const notes = [
    ...(report.inProgressChapter ? [inProgressNote(report.inProgressChapter)] : []),
    ...(report.gameCleared && report.chapters.length > 0 ? [replayNote()] : []),
  ];
  return [summaryLine(file), ...notes, ...body];
}
