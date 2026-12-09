// Builds DOM nodes from report values. Returns nodes; never touches the live page.
import { missingDresses } from "./dress-report.ts";
import type { CharacterReport, DressReport, Upcoming } from "./dress-report.ts";
import { DRESS_SLOTS } from "./save-format.ts";
import type { Dress } from "./save-format.ts";

/** The loaded file as the summary shows it; main.ts formats the date so this module stays clock- and locale-free. */
export interface FileInfo {
  readonly name: string;
  readonly modifiedText: string;
}

export interface ElementOptions {
  readonly className?: string;
  readonly text?: string;
  readonly attrs?: Readonly<Record<string, string>>;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const ICON_PATHS = {
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  pending: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z",
} as const;
type IconName = keyof typeof ICON_PATHS;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  { className, text, attrs }: ElementOptions = {},
  children: readonly (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  const attributes = Object.entries(attrs ?? {});
  for (const [name, value] of attributes) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "size-5");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", ICON_PATHS[name]);
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  return svg;
}

function progressRing(owned: number, total: number): HTMLDivElement {
  const ring = el("div", {
    className: `radial-progress text-sm font-semibold ${owned === total ? "text-success" : "text-primary"}`,
    text: `${String(owned)}/${String(total)}`,
    attrs: { role: "progressbar", "aria-valuenow": String(owned), "aria-valuemin": "0", "aria-valuemax": String(total) },
  });
  // CSSOM, not a style attribute, so the page's style-src 'self' policy still applies.
  ring.style.setProperty("--value", String(Math.round((owned / total) * 100)));
  ring.style.setProperty("--size", "3.5rem");
  ring.style.setProperty("--thickness", "5px");
  return ring;
}

export function dressName(dress: Dress): string {
  return `${dress.label} · ${dress.look}`;
}

function dressStatusIcon(isOwned: boolean): HTMLSpanElement {
  return isOwned
    ? el("span", { className: "grid size-8 place-items-center rounded-full bg-success text-success-content", attrs: { title: "Owned" } }, [icon("check")])
    : el("span", { className: "grid size-8 place-items-center rounded-full border-2 border-base-content/25 text-base-content/40", attrs: { title: "Missing" } }, [icon("pending")]);
}

// Only missing dresses show how to get them; owned ones stay one line so the
// whole report fits on a laptop screen without scrolling.
function dressRow(dress: Dress, isOwned: boolean): HTMLLIElement {
  return el("li", { className: "list-row items-center py-2" }, [
    dressStatusIcon(isOwned),
    el("div", { className: "min-w-0" }, [
      el("div", { className: "font-medium" }, [
        dress.label,
        el("span", { className: "font-normal text-base-content/60", text: ` · ${dress.look}` }),
      ]),
      isOwned ? "" : el("div", { className: "text-xs text-base-content/70", text: dress.hint }),
    ]),
  ]);
}

const OUTCOME_BADGES: Readonly<Record<Upcoming, readonly [badgeClass: string, badgeText: string]>> = {
  new: ["badge-success", "New dress"],
  owned: ["badge-warning", "Already owned"],
  undecided: ["badge-ghost", "Not chosen yet"],
  "in-chapter": ["badge-ghost", "Chapter 9"],
};

function upcomingDescription(character: CharacterReport): string {
  if (character.upcoming === "in-chapter") return "Sam's or Madam M's quests";
  if (character.upcomingSlot === null) return character.decidedBy;
  const choice = character.choiceLabels ? ` (${character.choiceLabels[character.upcomingSlot]})` : "";
  return `${dressName(character.dresses[character.upcomingSlot])}${choice}`;
}

function thisRunFooter(character: CharacterReport): HTMLElement {
  const [badgeClass, badgeText] = OUTCOME_BADGES[character.upcoming];
  return el("footer", { className: "flex items-center justify-between gap-2 text-sm" }, [
    el("span", { className: "min-w-0 text-base-content/70" }, [
      el("span", { className: "font-medium text-base-content", text: "This run: " }),
      upcomingDescription(character),
    ]),
    el("span", { className: `badge badge-sm badge-soft shrink-0 ${badgeClass}`, text: badgeText }),
  ]);
}

function characterCard(character: CharacterReport): HTMLElement {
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
        DRESS_SLOTS.map((slot) => dressRow(character.dresses[slot], character.owned[slot]))),
      thisRunFooter(character),
    ]),
  ]);
}

const ALL_COLLECTED: ElementOptions = {
  className: "text-sm text-success",
  attrs: { role: "status" },
  text: "All nine dresses obtained. Nothing left to collect in Wall Market.",
};
const COLLECTING_TIP: ElementOptions = {
  className: "text-sm text-base-content/70",
  text: "Tip: set Chapter 3 and Chapter 8 first, then one Chapter 9 clear can give all three. A choice only counts once its chapter is cleared.",
};

function summaryTip(missingCount: number): HTMLParagraphElement {
  return el("p", missingCount === 0 ? ALL_COLLECTED : COLLECTING_TIP);
}

function summaryHeader(report: DressReport, file: FileInfo): HTMLDivElement {
  return el("div", { className: "flex flex-wrap items-end justify-between gap-x-4 gap-y-1" }, [
    el("div", {}, [
      el("p", { className: "text-sm text-base-content/60", text: `${file.name} · saved ${file.modifiedText}` }),
      el("h2", { className: "text-xl font-semibold tracking-tight", text: `${String(report.ownedTotal)} of 9 dresses collected` }),
    ]),
    el("span", { className: "badge badge-secondary", text: `Chapter ${String(report.chapter)}` }),
    el("div", { className: "basis-full" }, [summaryTip(missingDresses(report).length)]),
  ]);
}

export function renderReport(report: DressReport, file: FileInfo): HTMLDivElement[] {
  return [
    summaryHeader(report, file),
    el("div", { className: "grid gap-4 md:grid-cols-3" }, report.characters.map((character) => characterCard(character))),
  ];
}
