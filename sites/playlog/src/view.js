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

// An SVG chevron that turns over when the row opens (CSS: .row-chevron).
const chevron = () => el("span", { className: "row-chevron" }, [icon("expand", "size-6")]);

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
  return el("summary", { className: "collapse-title flex flex-col gap-2" }, [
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
// Chips stay quieter than the enemy name above them: small, no border, muted surface.
function areaChips(areas) {
  if (areas.length === 0) {
    return el("span", { className: "block text-xs text-base-content/70", text: "Area not listed in guides" });
  }
  return el("span", { className: "mt-1 block" }, [
    srOnly("Areas: "),
    el("ul", { className: "flex flex-wrap gap-1" },
      areas.map((area) => el("li", { className: "area-chip", text: area }))),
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

// A check, or a faint dot for "not yet". The label beside it shows only in the
// phone layout, where the table becomes one card per enemy and has no header row.
function tick(achieved, entry) {
  return el("td", { className: `bl-stat ${achieved ? "" : "is-missing"}` }, [
    achieved ? icon("check", "size-4 shrink-0 text-success") : el("span", { className: "bl-dot", attrs: { "aria-hidden": "true" } }),
    el("span", { className: "bl-label", text: SHORT_LABELS[entry.id] }),
    srOnly(achieved ? " yes" : " no"),
  ]);
}

function battleLogRow(item) {
  const achieved = new Set(item.battleLog.achieved);
  return el("tr", { attrs: { title: item.key } }, [
    el("td", { className: "bl-num", text: paddedNumber(item.number) }),
    el("td", { className: "bl-enemy" }, [
      el("span", { className: `block font-medium ${item.done ? "" : "text-base-content/70"}`, text: item.name }),
      item.done ? "" : el("span", { className: "block text-xs text-base-content/70", text: "Not in Enemy Intel yet" }),
      areaChips(item.areas),
    ]),
    el("td", { className: "bl-defeated" }, [String(item.battleLog.defeated), el("span", { className: "bl-label", text: " defeated" })]),
    ...BATTLE_LOG_ENTRIES.map((entry) => tick(achieved.has(entry.id), entry)),
  ]);
}

function battleLogTable(items) {
  const header = el("tr", {}, [
    el("th", { className: "text-end", text: "#" }), el("th", { text: "Enemy" }), el("th", { className: "text-end", text: "Defeated" }),
    ...BATTLE_LOG_ENTRIES.map((entry) => el("th", { className: "text-center", attrs: { title: entry.label } }, [SHORT_LABELS[entry.id]])),
  ]);
  // The scroll box is focusable so keyboard users can scroll it too.
  return el("div", { className: "battle-log-scroll", attrs: { tabindex: "0", role: "region", "aria-label": "Battle Log table" } }, [
    el("table", { className: "battle-log table table-sm table-pin-rows" }, [
      el("thead", {}, [header]),
      el("tbody", {}, items.map(battleLogRow)),
    ]),
  ]);
}

const totalDefeated = (items) => items.reduce((sum, item) => sum + item.battleLog.defeated, 0);

/** Its own dropdown, separate from the Play Log rows (the game shows it per enemy in Enemy Intel). */
function battleLogSection(items) {
  return el("details", { className: "playlog-row collapse bg-base-200" }, [
    el("summary", { className: "collapse-title flex items-center gap-3" }, [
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
  return el("details", { className: "playlog-row collapse bg-base-200" }, [
    rowSummary(row),
    el("div", { className: "collapse-content @container" }, [(ROW_DETAILS[row.id] ?? itemsDetails)(row)]),
  ]);
}

// The Play Log rows, with the Battle Log dropdown placed after the two enemy rows.
function playLogSections(report) {
  const enemyIntel = report.rows.find((row) => row.id === "enemy-intel");
  return report.rows.flatMap((row) => (row.id === "enemies-assessed" ? [playLogRow(row), battleLogSection(enemyIntel.items)] : [playLogRow(row)]));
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
    report.story === "intermission" ? intermissionNotice() : el("div", { className: "playlog-grid" }, playLogSections(report)),
  ];
}
