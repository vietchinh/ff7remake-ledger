// Builds DOM nodes from report values. Returns nodes; never touches the live page.
import { missingDresses } from "./dress-report.js";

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

// Only missing dresses show how to get them; owned ones stay one line so the
// whole report fits on a laptop screen without scrolling.
function dressRow(dress, owned) {
  return el("li", { className: "list-row items-center py-2" }, [
    dressStatusIcon(owned),
    el("div", { className: "min-w-0" }, [
      el("div", { className: "font-medium" }, [
        dress.label,
        el("span", { className: "font-normal text-base-content/60", text: ` · ${dress.look}` }),
      ]),
      owned ? "" : el("div", { className: "text-xs text-base-content/70", text: dress.hint }),
    ]),
  ]);
}

const OUTCOME_BADGES = {
  new: ["badge-success", "New dress"],
  owned: ["badge-warning", "Already owned"],
  undecided: ["badge-ghost", "Not chosen yet"],
  "in-chapter": ["badge-ghost", "Chapter 9"],
};

function upcomingDescription(character) {
  if (character.upcoming === "in-chapter") return "Sam's or Madam M's quests";
  if (character.upcomingSlot === null) return character.decidedBy;
  const choice = character.choiceLabels ? ` (${character.choiceLabels[character.upcomingSlot]})` : "";
  return `${dressName(character.dresses[character.upcomingSlot])}${choice}`;
}

function thisRunFooter(character) {
  const [badgeClass, badgeText] = OUTCOME_BADGES[character.upcoming];
  return el("footer", { className: "flex items-center justify-between gap-2 text-sm" }, [
    el("span", { className: "min-w-0 text-base-content/70" }, [
      el("span", { className: "font-medium text-base-content", text: "This run: " }),
      upcomingDescription(character),
    ]),
    el("span", { className: `badge badge-sm badge-soft shrink-0 ${badgeClass}`, text: badgeText }),
  ]);
}

function characterCard(character) {
  return el("article", { className: "card bg-base-200" }, [
    el("div", { className: "card-body gap-3 p-5" }, [
      el("header", { className: "flex items-center justify-between gap-3" }, [
        el("div", {}, [
          el("h3", { className: "card-title text-xl", text: character.name }),
          el("p", { className: "text-sm text-base-content/60", text: character.decidedBy }),
        ]),
        progressRing(character.ownedCount, character.dresses.length),
      ]),
      el("ul", { className: "list rounded-box bg-base-100" },
        character.dresses.map((dress, slot) => dressRow(dress, character.owned[slot]))),
      thisRunFooter(character),
    ]),
  ]);
}

function summaryTip(missingCount) {
  return missingCount === 0
    ? el("p", { role: "status", className: "text-sm text-success", text: "All nine dresses obtained. Nothing left to collect in Wall Market." })
    : el("p", { className: "text-sm text-base-content/70",
        text: "Tip: set Chapter 3 and Chapter 8 first, then one Chapter 9 clear can give all three. A choice only counts once its chapter is cleared." });
}

function summaryHeader(report, file) {
  return el("div", { className: "flex flex-wrap items-end justify-between gap-x-4 gap-y-1" }, [
    el("div", {}, [
      el("p", { className: "text-sm text-base-content/60", text: `${file.name} · saved ${file.modifiedText}` }),
      el("h2", { className: "text-xl font-semibold tracking-tight", text: `${report.ownedTotal} of 9 dresses collected` }),
    ]),
    el("span", { className: "badge badge-secondary", text: `Chapter ${report.chapter}` }),
    el("div", { className: "basis-full" }, [summaryTip(missingDresses(report).length)]),
  ]);
}

/** @param file {{name: string, modifiedText: string}} */
export function renderReport(report, file) {
  return [
    summaryHeader(report, file),
    el("div", { className: "grid gap-4 md:grid-cols-3" }, report.characters.map(characterCard)),
  ];
}
