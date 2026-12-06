// Builds DOM nodes from report values. Returns nodes; never touches the live page.
import { BATTLE_LOG_ENTRIES, ENEMY_SKILL_PREREQUISITE } from "./save-format.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const ICON_PATHS = {
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  pending: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z",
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

function statusIcon(done) {
  return done
    ? el("span", { className: "grid size-7 shrink-0 place-items-center rounded-full bg-success text-success-content", attrs: { title: "Done" } }, [icon("check", "size-4")])
    : el("span", { className: "grid size-7 shrink-0 place-items-center rounded-full border-2 border-base-content/25 text-base-content/40", attrs: { title: "Missing" } }, [icon("pending", "size-4")]);
}

function progressBar(done, total) {
  const bar = el("progress", {
    className: `progress h-1.5 ${done === total ? "progress-success" : "progress-primary"}`,
    attrs: { value: String(done), max: String(total), "aria-hidden": "true" },
  });
  return bar;
}

function rowSummary(row) {
  return el("summary", { className: "collapse-title flex flex-col gap-2 pe-12" }, [
    el("div", { className: "flex items-baseline justify-between gap-4" }, [
      el("span", { className: "font-medium", text: row.label }),
      el("span", { className: `font-semibold tabular-nums ${row.done === row.total ? "text-success" : ""}`, text: `${row.done}/${row.total}` }),
    ]),
    progressBar(row.done, row.total),
  ]);
}

function enemySkillItem(skill) {
  return el("li", { className: "list-row items-start py-2" }, [
    statusIcon(skill.done),
    el("div", { className: "min-w-0" }, [
      el("div", { className: "font-medium", text: skill.name }),
      el("div", { className: "text-xs text-base-content/60", text: skill.description }),
      skill.done ? "" : el("div", { className: "mt-1 text-xs text-base-content/80" }, [
        el("span", { className: "font-medium", text: "How to learn: " }), skill.howToLearn,
      ]),
    ]),
  ]);
}

function enemySkillsDetails(row) {
  return el("div", { className: "flex flex-col gap-2" }, [
    el("ul", { className: "list rounded-box bg-base-100" }, row.items.map(enemySkillItem)),
    el("p", { className: "text-xs text-base-content/60", text: ENEMY_SKILL_PREREQUISITE }),
  ]);
}

// One chip per area, like the separate rows of the in-game "Areas Encountered" list.
function areaChips(areas) {
  if (areas.length === 0) {
    return el("span", { className: "text-xs text-base-content/50", text: "Area not listed in guides" });
  }
  return el("span", { className: "mt-0.5 flex flex-wrap gap-1", attrs: { "aria-label": `Areas: ${areas.join(", ")}` } },
    areas.map((area) => el("span", { className: "badge badge-xs h-auto whitespace-nowrap bg-base-300 px-1.5 py-0.5 text-[0.7rem] text-base-content/80", text: area })));
}

function missingEnemiesDetails(row) {
  const missing = row.items.filter((item) => !item.done);
  if (missing.length === 0) {
    return el("p", { className: "text-sm text-success", text: "Complete. Nothing missing." });
  }
  return el("div", { className: "flex flex-col gap-2" }, [
    el("p", { className: "text-sm text-base-content/70", text: `Missing (${missing.length}):` }),
    el("ul", { className: "grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3" },
      missing.map((item) => el("li", { className: "flex items-baseline gap-2", attrs: { title: item.key } }, [
        el("span", { className: "w-8 shrink-0 text-right text-xs tabular-nums text-base-content/50", text: item.number ? String(item.number).padStart(3, "0") : "" }),
        el("span", { className: "min-w-0" }, [
          el("span", { className: "block", text: item.name }),
          areaChips(item.areas),
        ]),
      ]))),
    el("p", { className: "text-xs text-base-content/50", text: "Areas from GameWith's enemy list, cross-checked against in-game Enemy Intel screens." }),
  ]);
}

const SHORT_LABELS = {
  assessed: "Assessed", staggered: "Staggered", partCrippled: "Crippled",
  weaknessExploited: "Weakness", struckByLimitBreak: "Limit Break", skillLearned: "Skill",
};

function tick(achieved, label) {
  return achieved
    ? el("span", { className: "text-success", attrs: { title: label, "aria-label": label } }, [icon("check", "inline size-4")])
    : el("span", { className: "text-base-content/25", text: "·", attrs: { "aria-label": `not ${label}` } });
}

function battleLogRow(item) {
  const achieved = new Set(item.battleLog.achieved);
  return el("tr", { attrs: { title: item.key } }, [
    el("td", { className: "tabular-nums text-base-content/50", text: item.number ? String(item.number).padStart(3, "0") : "" }),
    el("td", { className: `min-w-72 ${item.done ? "" : "text-base-content/50"}` }, [
      el("span", { className: "block", text: item.name }),
      areaChips(item.areas),
    ]),
    el("td", { className: "text-right tabular-nums", text: String(item.battleLog.defeated) }),
    ...BATTLE_LOG_ENTRIES.map((entry) => el("td", { className: "text-center" }, [tick(achieved.has(entry.id), entry.label)])),
  ]);
}

function battleLogTable(items) {
  const header = el("tr", {}, [
    el("th", { text: "#" }), el("th", { text: "Enemy" }), el("th", { className: "text-right", text: "Defeated" }),
    ...BATTLE_LOG_ENTRIES.map((entry) => el("th", { className: "text-center", text: SHORT_LABELS[entry.id] })),
  ]);
  return el("div", { className: "flex flex-col gap-2" }, [
    el("div", { className: "max-h-[28rem] overflow-auto rounded-box bg-base-100" }, [
      el("table", { className: "table table-xs table-pin-rows" }, [
        el("thead", {}, [header]),
        el("tbody", {}, items.map(battleLogRow)),
      ]),
    ]),
  ]);
}

const totalDefeated = (items) => items.reduce((sum, item) => sum + item.battleLog.defeated, 0);

/** Its own dropdown, separate from the Play Log rows (the game shows it per enemy in Enemy Intel). */
function battleLogSection(items) {
  return el("details", { className: "collapse collapse-arrow bg-base-200" }, [
    el("summary", { className: "collapse-title flex items-baseline justify-between gap-4 pe-12" }, [
      el("span", { className: "font-medium", text: "Battle Log" }),
      el("span", { className: "text-sm tabular-nums text-base-content/70", text: `${totalDefeated(items).toLocaleString()} enemies defeated` }),
    ]),
    el("div", { className: "collapse-content" }, [battleLogTable(items)]),
  ]);
}

const ROW_DETAILS = {
  "enemy-skills": enemySkillsDetails,
  "enemy-intel": missingEnemiesDetails,
  "enemies-assessed": missingEnemiesDetails,
};

function playLogRow(row) {
  return el("details", { className: "collapse collapse-arrow bg-base-200" }, [
    rowSummary(row),
    el("div", { className: "collapse-content" }, [ROW_DETAILS[row.id](row)]),
  ]);
}

// The Play Log rows, with the Battle Log dropdown placed after the two enemy rows.
function playLogSections(report) {
  const enemyIntel = report.rows.find((row) => row.id === "enemy-intel");
  return report.rows.flatMap((row) => (row.id === "enemies-assessed" ? [playLogRow(row), battleLogSection(enemyIntel.items)] : [playLogRow(row)]));
}

/** @param file {{name: string, modifiedText: string}} */
export function renderReport(report, file) {
  return [
    el("div", { className: "flex flex-wrap items-end justify-between gap-x-4 gap-y-1" }, [
      el("p", { className: "text-sm text-base-content/60", text: `${file.name} · saved ${file.modifiedText}` }),
      el("span", { className: "badge badge-secondary", text: `Chapter ${report.chapter}` }),
    ]),
    el("div", { className: "flex flex-col gap-2" }, playLogSections(report)),
  ];
}
