// Builds DOM nodes from report values. Returns nodes; never touches the live page.
import { BATTLE_LOG_ENTRIES, ENEMY_SKILL_PREREQUISITE } from "./save-format.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const ICON_PATHS = {
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  pending: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z",
  info: "M11 7h2v2h-2zm0 4h2v6h-2zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z",
  expand: "M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z",
};

export function el(tag, { className, text, attrs } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  Object.entries(attrs ?? {}).forEach(([name, value]) => node.setAttribute(name, value));
  node.append(...children);
  return node;
}

function icon(name, className) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", ICON_PATHS[name]);
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  return svg;
}

const srOnly = (text) => el("span", { className: "sr-only", text });

// The state is spoken as text: a title or aria-label on a plain span is not announced reliably.
function statusIcon(done) {
  return done
    ? el("span", { className: "grid size-7 shrink-0 place-items-center rounded-full bg-success text-success-content" }, [icon("check", "size-4"), srOnly("Done: ")])
    : el("span", { className: "grid size-7 shrink-0 place-items-center rounded-full border-2 border-base-content/50 text-base-content/70" }, [icon("pending", "size-4"), srOnly("Missing: ")]);
}

// An SVG chevron (not daisyUI's border-drawn collapse-arrow) that turns over when
// its row (a .group) opens.
const chevron = () =>
  el("span", { className: "grid size-6 shrink-0 place-items-center text-base-content/80 transition-[rotate] duration-200 group-open:rotate-180" }, [icon("expand", "size-6")]);

// A Play Log row is a daisyUI collapse on a surface-container card. Open, it spans
// both columns of the grid.
const ROW_CLASS = "group collapse min-w-0 bg-base-200";

// Its title: compact padding, the M3 state layer (on-surface at 8% hovered, 10%
// pressed, painted as a gradient so it stacks on the surface colour), and, while
// open, pinned to the top so a long list can always be closed again (the Battle
// Log is 115 cards on a phone).
const ROW_TITLE_CLASS =
  "collapse-title min-h-0 rounded-box py-2 pe-4 " +
  "hover:bg-linear-to-r hover:from-base-content/8 hover:to-base-content/8 " +
  "active:bg-linear-to-r active:from-base-content/10 active:to-base-content/10 " +
  "group-open:sticky group-open:top-0 group-open:z-10 group-open:rounded-b-none group-open:bg-base-200";

// "19/20" on screen, "19 of 20" to a screen reader.
function countText(done, total) {
  return [String(done), srOnly(" of "), el("span", { text: "/", attrs: { "aria-hidden": "true" } }), String(total)];
}

function progressBar(done, total) {
  const bar = el("progress", {
    className: `progress h-1.5 ${done === total ? "progress-success" : "progress-primary"}`,
    attrs: { value: String(done), max: String(total), "aria-hidden": "true" },
  });
  return bar;
}

function rowSummary(row) {
  return el("summary", { className: `${ROW_TITLE_CLASS} flex flex-col gap-1.5` }, [
    el("div", { className: "flex items-center gap-3" }, [
      el("span", { className: "me-auto font-medium", text: row.label }),
      el("span", { className: `shrink-0 font-semibold tabular-nums ${row.done === row.total ? "text-success" : ""}` }, countText(row.done, row.total)),
      chevron(),
    ]),
    progressBar(row.done, row.total),
  ]);
}

function enemySkillItem(skill) {
  return el("li", { className: "list-row items-start py-2" }, [
    statusIcon(skill.done),
    el("div", { className: "min-w-0" }, [
      el("div", { className: "font-medium", text: skill.name }),
      el("div", { className: "text-xs text-base-content/70", text: skill.description }),
      skill.done ? "" : el("div", { className: "mt-1 text-xs text-base-content/80" }, [
        el("span", { className: "font-medium", text: "How to learn: " }), skill.howToLearn,
      ]),
    ]),
  ]);
}

function enemySkillsDetails(row) {
  return el("div", { className: "flex flex-col gap-2" }, [
    el("ul", { className: "list rounded-box bg-base-100" }, row.items.map(enemySkillItem)),
    el("p", { className: "text-xs text-base-content/70", text: ENEMY_SKILL_PREREQUISITE }),
  ]);
}

// One chip per area, like the separate rows of the in-game "Areas Encountered" list.
// daisyUI soft badges as M3 tonal chips (8dp corners), smaller than the name they belong to.
function areaChips(areas) {
  if (areas.length === 0) {
    return el("span", { className: "block text-xs text-base-content/70", text: "Area not listed in guides" });
  }
  return el("span", { className: "mt-1 block" }, [
    srOnly("Areas: "),
    el("ul", { className: "flex flex-wrap gap-1" },
      areas.map((area) => el("li", { className: "badge badge-sm badge-soft px-1.5 whitespace-nowrap", text: area }))),
  ]);
}

const paddedNumber = (number) => (number ? String(number).padStart(3, "0") : "");

// Long lists read top-to-bottom in columns (not zig-zag across a grid) so the
// numbering and chapter order can be scanned down.
function missingList(items, renderItem, columnsClass) {
  return el("ul", { className: `gap-x-8 text-sm ${columnsClass}` }, items.map(renderItem));
}

function missingCount(count) {
  return el("p", { className: "text-sm font-medium text-base-content/80", text: `${count} missing` });
}

function missingEnemy(item) {
  return el("li", { className: "flex break-inside-avoid items-baseline gap-2 pb-2", attrs: { title: item.key } }, [
    el("span", { className: "w-7 shrink-0 text-end text-xs tabular-nums text-base-content/70", text: paddedNumber(item.number) }),
    el("span", { className: "min-w-0" }, [
      el("span", { className: "block", text: item.name }),
      areaChips(item.areas),
    ]),
  ]);
}

function missingEnemiesDetails(row) {
  const missing = row.items.filter((item) => !item.done);
  if (missing.length === 0) {
    return el("p", { className: "text-sm text-success", text: "Complete. Nothing missing." });
  }
  return el("div", { className: "flex flex-col gap-2" }, [
    missingCount(missing.length),
    missingList(missing, missingEnemy, "@lg:columns-2 @3xl:columns-3"),
    el("p", { className: "text-xs text-base-content/70", text: "Areas from GameWith's enemy list, cross-checked against in-game Enemy Intel screens." }),
  ]);
}

const SHORT_LABELS = {
  assessed: "Assessed", staggered: "Staggered", partCrippled: "Crippled",
  weaknessExploited: "Weakness", struckByLimitBreak: "Limit Break", skillLearned: "Skill",
};

// The Battle Log is a daisyUI table while its own box is at least 48rem wide
// (@3xl container). Narrower (@max-3xl), each row becomes one card:
//     number | name (+ areas)              defeated
//            | six achievements in a 3 x 2 grid, each with its label.
// The header row then stays for screen readers only.
const BATTLE_LOG = {
  scroll: "block rounded-box bg-base-100 focus-visible:-outline-offset-3 @3xl:max-h-[28rem] @3xl:overflow-auto",
  head: "@max-3xl:sr-only",
  th: "text-xs font-medium text-base-content/80",
  row: "@max-3xl:grid @max-3xl:grid-cols-[2rem_1fr_1fr_1fr] @max-3xl:gap-x-2 @max-3xl:gap-y-1.5 @max-3xl:border-b @max-3xl:border-base-content/10 @max-3xl:p-3 @max-3xl:last:border-b-0",
  num: "w-10 pt-2.5 align-top text-end text-xs tabular-nums text-base-content/70 @max-3xl:block @max-3xl:w-auto @max-3xl:border-0 @max-3xl:p-0 @max-3xl:pt-0.5",
  enemy: "min-w-64 align-top @max-3xl:col-[2/5] @max-3xl:row-start-1 @max-3xl:block @max-3xl:min-w-0 @max-3xl:border-0 @max-3xl:p-0",
  enemyName: "block font-medium @max-3xl:pe-24",
  defeated: "text-end align-top tabular-nums @max-3xl:col-start-4 @max-3xl:row-start-1 @max-3xl:block @max-3xl:justify-self-end @max-3xl:border-0 @max-3xl:p-0 @max-3xl:text-sm @max-3xl:whitespace-nowrap",
  defeatedLabel: "hidden text-xs text-base-content/70 @max-3xl:inline",
  stat: "text-center align-top @max-3xl:flex @max-3xl:items-center @max-3xl:gap-1.5 @max-3xl:border-0 @max-3xl:p-0 @max-3xl:text-start @max-3xl:text-xs @max-3xl:whitespace-nowrap",
  statFirstInLine: "@max-3xl:col-start-2",
  statMissing: "@max-3xl:text-base-content/70",
  label: "hidden @max-3xl:inline",
};

// A check, or a daisyUI status dot for "not yet". The label beside it shows only
// in the card layout, which has no visible header row.
function tick(achieved, entry, index) {
  const className = [BATTLE_LOG.stat, index % 3 === 0 ? BATTLE_LOG.statFirstInLine : "", achieved ? "" : BATTLE_LOG.statMissing].join(" ");
  return el("td", { className }, [
    achieved ? icon("check", "inline size-4 shrink-0 text-success") : el("span", { className: "status mx-1", attrs: { "aria-hidden": "true" } }),
    el("span", { className: BATTLE_LOG.label, text: SHORT_LABELS[entry.id] }),
    srOnly(achieved ? " yes" : " no"),
  ]);
}

function battleLogRow(item) {
  const achieved = new Set(item.battleLog.achieved);
  return el("tr", { className: BATTLE_LOG.row, attrs: { title: item.key } }, [
    el("td", { className: BATTLE_LOG.num, text: paddedNumber(item.number) }),
    el("td", { className: BATTLE_LOG.enemy }, [
      el("span", { className: `${BATTLE_LOG.enemyName} ${item.done ? "" : "text-base-content/70"}`, text: item.name }),
      item.done ? "" : el("span", { className: "block text-xs text-base-content/70", text: "Not in Enemy Intel yet" }),
      areaChips(item.areas),
    ]),
    el("td", { className: BATTLE_LOG.defeated }, [String(item.battleLog.defeated), el("span", { className: BATTLE_LOG.defeatedLabel, text: " defeated" })]),
    ...BATTLE_LOG_ENTRIES.map((entry, index) => tick(achieved.has(entry.id), entry, index)),
  ]);
}

function battleLogTable(items) {
  const header = el("tr", {}, [
    el("th", { className: `${BATTLE_LOG.th} text-end`, text: "#" }), el("th", { className: BATTLE_LOG.th, text: "Enemy" }),
    el("th", { className: `${BATTLE_LOG.th} text-end`, text: "Defeated" }),
    ...BATTLE_LOG_ENTRIES.map((entry) => el("th", { className: `${BATTLE_LOG.th} text-center`, attrs: { title: entry.label } }, [SHORT_LABELS[entry.id]])),
  ]);
  // The scroll box is focusable so keyboard users can scroll it too.
  return el("div", { className: BATTLE_LOG.scroll, attrs: { tabindex: "0", role: "region", "aria-label": "Battle Log table" } }, [
    el("table", { className: "table table-sm table-pin-rows" }, [
      el("thead", { className: BATTLE_LOG.head }, [header]),
      el("tbody", {}, items.map(battleLogRow)),
    ]),
  ]);
}

const totalDefeated = (items) => items.reduce((sum, item) => sum + item.battleLog.defeated, 0);

/** Its own dropdown, separate from the Play Log rows (the game shows it per enemy in Enemy Intel). */
function battleLogSection(items) {
  return el("details", { className: ROW_CLASS }, [
    el("summary", { className: `${ROW_TITLE_CLASS} flex items-center gap-3` }, [
      el("span", { className: "me-auto font-medium", text: "Battle Log" }),
      el("span", { className: "text-sm tabular-nums text-base-content/80", text: `${totalDefeated(items).toLocaleString()} enemies defeated` }),
      chevron(),
    ]),
    el("div", { className: "collapse-content @container" }, [battleLogTable(items)]),
  ]);
}

// Secondary lines of an item: its group (chapter / character), the game's own
// mastery condition for weapons, and a cross-checked "how to get" hint.
function itemLines(item, { showNote = true } = {}) {
  return [
    item.note && showNote ? el("span", { className: "text-xs text-base-content/70", text: item.note }) : "",
    item.mastery ? el("span", { className: "block text-xs text-base-content/70", text: `Ability mastery: ${item.mastery}` }) : "",
    item.hint ? el("span", { className: "block text-xs text-base-content/80", text: item.hint }) : "",
  ];
}

// Rows without numbers (manuscripts, simulator battles) get no empty number gutter.
function itemNumber(item) {
  return item.number ? el("span", { className: "w-7 shrink-0 text-end text-xs tabular-nums text-base-content/70", text: item.number }) : "";
}

// Inside a note group (e.g. "Cloud") the note is the heading, so it isn't repeated per item.
function missingItem(item, { showNote = true } = {}) {
  return el("li", { className: "flex break-inside-avoid items-baseline gap-2 pb-2" }, [
    itemNumber(item),
    el("span", { className: "min-w-0" }, [el("span", { className: "me-2", text: item.name }), ...itemLines(item, { showNote })]),
  ]);
}

// Missing items sharing a note (the character, for manuscripts) are listed under it.
function noteGroup([note, items]) {
  return el("section", { className: "flex min-w-0 flex-col gap-1.5" }, [
    el("h3", { className: "text-sm font-semibold", text: `${note} (${items.length})` }),
    el("ul", { className: "text-sm" }, items.map((item) => missingItem(item, { showNote: false }))),
  ]);
}

function missingItems(missing) {
  const everyItemHasNote = missing.every((item) => item.note);
  if (everyItemHasNote) {
    return el("div", { className: "grid gap-x-8 gap-y-3 @2xl:grid-cols-2" }, Object.entries(Object.groupBy(missing, (item) => item.note)).map(noteGroup));
  }
  const hasLongLines = missing.some((item) => item.hint || item.mastery);
  return missingList(missing, missingItem, hasLongLines ? "@2xl:columns-2" : "@lg:columns-2 @3xl:columns-3");
}

function shortListItem(item) {
  return el("li", { className: "list-row items-start py-2" }, [
    statusIcon(item.done),
    el("div", { className: "min-w-0" }, [
      el("div", { className: "font-medium", text: item.name }),
      ...(item.done ? [] : itemLines(item)),
    ]),
  ]);
}

// Short rows (dresses, resolutions) list every item with its status, like the
// enemy skills; long rows list only what is missing.
const SHORT_ROW_MAX = 4;

function itemsDetails(row) {
  if (row.items.length <= SHORT_ROW_MAX) {
    return el("ul", { className: "list rounded-box bg-base-100" }, row.items.map(shortListItem));
  }
  const missing = row.items.filter((item) => !item.done);
  if (missing.length === 0) {
    return el("p", { className: "text-sm text-success", text: "Complete. Nothing missing." });
  }
  return el("div", { className: "flex flex-col gap-2" }, [missingCount(missing.length), missingItems(missing)]);
}

const ROW_DETAILS = {
  "enemy-skills": enemySkillsDetails,
  "enemy-intel": missingEnemiesDetails,
  "enemies-assessed": missingEnemiesDetails,
};

function playLogRow(row) {
  return el("details", { className: ROW_CLASS }, [
    rowSummary(row),
    el("div", { className: "collapse-content @container" }, [(ROW_DETAILS[row.id] ?? itemsDetails)(row)]),
  ]);
}

// The Play Log rows, with the Battle Log dropdown placed after the two enemy rows.
function playLogSections(report) {
  const enemyIntel = report.rows.find((row) => row.id === "enemy-intel");
  return report.rows.flatMap((row) => (row.id === "enemies-assessed" ? [playLogRow(row), battleLogSection(enemyIntel.items)] : [playLogRow(row)]));
}

// Two independent columns on wide screens (first half left, second half
// right, in the game's order), so opening a row only grows its own column and
// never reflows the other one. On narrow screens they stack into one list.
function playLogColumns(sections) {
  const half = Math.ceil(sections.length / 2);
  const column = (part) => el("div", { className: "flex min-w-0 flex-col gap-2" }, part);
  return el("div", { className: "grid items-start gap-2 lg:grid-cols-2" }, [column(sections.slice(0, half)), column(sections.slice(half))]);
}

// Shown instead of rows: the INTERmission Play Log counts other things (Fort
// Condor, Happy Turtle flyers, Yuffie's manuscripts), which aren't decoded yet.
function intermissionNotice() {
  return el("div", { className: "alert alert-info alert-soft items-start", attrs: { role: "status" } }, [
    icon("info", "size-6 shrink-0 text-info"),
    el("span", {}, [
      el("span", { className: "block font-medium", text: "INTERmission saves aren't supported yet." }),
      "This looks like a save from Yuffie's INTERmission episode, whose Play Log counts different things. " +
        "Choose a save from the main story to see its Play Log.",
    ]),
  ]);
}

/** @param file {{name: string, modifiedText: string}} */
export function renderReport(report, file) {
  return [
    el("h2", { className: "sr-only", text: `Play Log from ${file.name}`, attrs: { id: "results-heading" } }),
    el("div", { className: "flex flex-wrap items-end justify-between gap-x-4 gap-y-1" }, [
      el("p", { className: "text-sm text-base-content/70", text: `${file.name}, saved ${file.modifiedText}` }),
      report.chapterLabel ? el("span", { className: "badge badge-secondary", text: report.chapterLabel }) : "",
    ]),
    report.story === "intermission" ? intermissionNotice() : playLogColumns(playLogSections(report)),
  ];
}
