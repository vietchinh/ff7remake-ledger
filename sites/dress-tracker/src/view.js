// Builds DOM nodes from report values. Returns nodes; never touches the live page.
import { missingDresses } from "./dress-report.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const ICON_PATHS = {
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  pending: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z",
  sparkle: "m12 2 2.1 6.4L20.5 10l-6.4 1.6L12 18l-2.1-6.4L3.5 10l6.4-1.6z",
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

function progressRing(owned, total) {
  const ring = el("div", {
    className: `radial-progress text-sm font-semibold ${owned === total ? "text-success" : "text-primary"}`,
    text: `${owned}/${total}`,
    attrs: { role: "progressbar", "aria-valuenow": String(owned), "aria-valuemin": "0", "aria-valuemax": String(total) },
  });
  // CSSOM, not a style attribute, so the page's style-src 'self' policy still applies.
  ring.style.setProperty("--value", String(Math.round((owned / total) * 100)));
  ring.style.setProperty("--size", "3.5rem");
  ring.style.setProperty("--thickness", "5px");
  return ring;
}

export function dressName(dress) {
  return `${dress.label} · ${dress.look}`;
}

function dressStatusIcon(owned) {
  return owned
    ? el("span", { className: "grid size-8 place-items-center rounded-full bg-success text-success-content", attrs: { title: "Owned" } }, [icon("check", "size-5")])
    : el("span", { className: "grid size-8 place-items-center rounded-full border-2 border-base-content/25 text-base-content/40", attrs: { title: "Missing" } }, [icon("pending", "size-5")]);
}

// Hints are left out here on purpose; they're listed in "Still to get", otherwise
// three narrow columns wrap every row onto five lines.
function dressRow(dress, owned) {
  return el("li", { className: "list-row items-center py-3" }, [
    dressStatusIcon(owned),
    el("div", { className: "min-w-0" }, [
      el("div", { className: "font-medium", text: dress.label }),
      el("div", { className: "text-sm text-base-content/60", text: dress.look }),
    ]),
    owned ? "" : el("span", { className: "badge badge-sm badge-ghost shrink-0", text: "Missing" }),
  ]);
}

function characterCard(character) {
  return el("article", { className: "card bg-base-200" }, [
    el("div", { className: "card-body gap-4" }, [
      el("header", { className: "flex items-center justify-between gap-3" }, [
        el("div", {}, [
          el("h3", { className: "card-title text-xl", text: character.name }),
          el("p", { className: "text-sm text-base-content/60", text: character.decidedBy }),
        ]),
        progressRing(character.ownedCount, character.dresses.length),
      ]),
      el("ul", { className: "list rounded-box bg-base-100" },
        character.dresses.map((dress, slot) => dressRow(dress, character.owned[slot]))),
    ]),
  ]);
}

const OUTCOME_BADGES = {
  new: ["badge-success", "New dress"],
  owned: ["badge-warning", "Already owned"],
  undecided: ["badge-ghost", "Not chosen yet"],
  "in-chapter": ["badge-ghost", "In Chapter 9"],
};

function upcomingDescription(character) {
  if (character.upcoming === "in-chapter") return "Set by your Wall Market rank";
  if (character.upcomingSlot === null) return character.decidedBy;
  const choice = character.choiceLabels ? ` (${character.choiceLabels[character.upcomingSlot]})` : "";
  return `${dressName(character.dresses[character.upcomingSlot])}${choice}`;
}

function upcomingRow(character) {
  const [badgeClass, badgeText] = OUTCOME_BADGES[character.upcoming];
  return el("li", { className: "list-row items-center" }, [
    el("div", { className: "avatar avatar-placeholder" }, [
      el("div", { className: "w-10 rounded-full bg-secondary text-secondary-content" }, [
        el("span", { className: "font-semibold", text: character.name[0] }),
      ]),
    ]),
    el("div", { className: "min-w-0" }, [
      el("div", { className: "font-medium", text: character.name }),
      el("div", { className: "text-sm text-base-content/60", text: upcomingDescription(character) }),
    ]),
    el("span", { className: `badge badge-soft shrink-0 ${badgeClass}`, text: badgeText }),
  ]);
}

function missingItem({ character, dress }) {
  return el("li", { className: "list-row" }, [
    el("span", { className: "grid size-9 place-items-center rounded-full bg-primary text-primary-content" }, [icon("sparkle", "size-5")]),
    el("div", {}, [
      el("div", { className: "font-medium", text: `${character}: ${dressName(dress)}` }),
      el("div", { className: "text-sm text-base-content/70", text: dress.hint }),
    ]),
  ]);
}

function sectionCard(title, subtitle, body) {
  return el("section", { className: "card bg-base-200" }, [
    el("div", { className: "card-body gap-4" }, [
      el("div", {}, [
        el("h2", { className: "card-title text-lg", text: title }),
        subtitle ? el("p", { className: "text-sm text-base-content/60", text: subtitle }) : "",
      ]),
      body,
    ]),
  ]);
}

function stillToGetCard(report) {
  const missing = missingDresses(report);
  if (missing.length === 0) {
    return sectionCard("All nine dresses obtained", null,
      el("div", { role: "status", className: "alert alert-success alert-soft", text: "Nothing left to collect in Wall Market." }));
  }
  return sectionCard(`Still to get · ${missing.length}`,
    "Set your Chapter 3 answer and Chapter 8 side quests first. Then one Chapter 9 clear can give a new dress to all three characters. Each choice only counts once you clear that chapter.",
    el("ul", { className: "list rounded-box bg-base-100" }, missing.map(missingItem)));
}

function summaryHeader(report, file) {
  return el("div", { className: "flex flex-wrap items-center justify-between gap-4" }, [
    el("div", {}, [
      el("p", { className: "text-sm text-base-content/60", text: `${file.name} · saved ${file.modifiedText}` }),
      el("h2", { className: "text-2xl font-semibold tracking-tight", text: `${report.ownedTotal} of 9 dresses collected` }),
    ]),
    el("span", { className: "badge badge-lg badge-secondary", text: `Chapter ${report.chapter}` }),
  ]);
}

/** @param file {{name: string, modifiedText: string}} */
export function renderReport(report, file) {
  return [
    summaryHeader(report, file),
    el("div", { className: "grid gap-4 md:grid-cols-3" }, report.characters.map(characterCard)),
    el("div", { className: "grid gap-4 lg:grid-cols-2" }, [
      sectionCard("This playthrough will give", "Based on the choices currently in this save",
        el("ul", { className: "list rounded-box bg-base-100" }, report.characters.map(upcomingRow))),
      stillToGetCard(report),
    ]),
  ];
}
