// Builds DOM nodes from report values. Returns nodes; never touches the live page.
import { el, icon, type ElementOptions } from "../../core/dom.ts";
import type { CharacterReport, DressReport, Upcoming } from "./report.ts";
import type { Dress } from "./catalogue.ts";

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

function dressName(dress: Dress): string {
  return `${dress.label} · ${dress.look}`;
}

function dressStatusIcon(isOwned: boolean): HTMLSpanElement {
  return isOwned
    ? el("span", { className: "grid size-8 place-items-center rounded-full bg-success text-success-content", attrs: { title: "Owned" } }, [icon("check", "size-5")])
    : el("span", { className: "grid size-8 place-items-center rounded-full border-2 border-outline text-base-content/70", attrs: { title: "Missing" } }, [icon("pending", "size-5")]);
}

// Only missing dresses show how to get them; owned ones stay one line so the
// whole report fits on a laptop screen without scrolling.
function dressRow(dress: Dress, isOwned: boolean): HTMLLIElement {
  return el("li", { className: "list-row items-center py-2" }, [
    dressStatusIcon(isOwned),
    el("div", { className: "min-w-0" }, [
      el("div", { className: "font-medium" }, [
        dress.label,
        el("span", { className: "font-normal text-base-content/70", text: ` · ${dress.look}` }),
      ]),
      isOwned ? "" : el("div", { className: "text-xs text-base-content/70", text: dress.hint }),
    ]),
  ]);
}

interface Badge {
  readonly className: string;
  readonly text: string;
}

const OUTCOME_BADGES: Readonly<Record<Upcoming, Badge>> = {
  new: { className: "badge-success", text: "New dress" },
  owned: { className: "badge-warning", text: "Already owned" },
  undecided: { className: "badge-ghost", text: "Not chosen yet" },
  "in-chapter": { className: "badge-ghost", text: "Chapter 9" },
};

function upcomingDescription(character: CharacterReport): string {
  if (character.upcoming === "in-chapter") return "Sam's or Madam M's quests";
  if (character.upcomingSlot === null) return character.decidedBy;
  const choice = character.choiceLabels ? ` (${character.choiceLabels[character.upcomingSlot]})` : "";
  return `${dressName(character.dresses[character.upcomingSlot])}${choice}`;
}

// What this run's choices give. Without what is missing (under "seen"), only
// when it is a dress the save already owns.
function thisRunFooter(character: CharacterReport): HTMLElement[] {
  if (!character.showsMissing && character.upcoming !== "owned") return [];
  const badge = OUTCOME_BADGES[character.upcoming];
  return [el("footer", { className: "flex items-center justify-between gap-2 text-sm" }, [
    el("span", { className: "min-w-0 text-base-content/70" }, [
      el("span", { className: "font-medium text-base-content", text: "This run: " }),
      upcomingDescription(character),
    ]),
    el("span", { className: `badge badge-sm badge-soft shrink-0 ${badge.className}`, text: badge.text }),
  ])];
}

function cardHeader(character: CharacterReport): HTMLElement {
  return el("header", { className: "flex items-center justify-between gap-3" }, [
    el("div", {}, [
      el("h3", { className: "card-title text-xl", text: character.name }),
      ...(character.showsMissing ? [el("p", { className: "text-sm text-base-content/70", text: character.decidedBy })] : []),
    ]),
    progressRing(character.ownedCount, character.dresses.length),
  ]);
}

// The dresses the report shows; with none (none owned), a neutral line.
const NONE_OWNED = { className: "text-sm text-base-content/70", text: "None obtained." } as const;

function dressList(character: CharacterReport): HTMLElement {
  return character.shownSlots.length === 0
    ? el("p", NONE_OWNED)
    : el("ul", { className: "list rounded-box border border-outline bg-base-100" },
      character.shownSlots.map((slot) => dressRow(character.dresses[slot], character.owned[slot])));
}

function characterCard(character: CharacterReport): HTMLElement {
  return el("article", { className: "card border border-outline bg-base-200" }, [
    el("div", { className: "card-body gap-3 p-5" }, [
      cardHeader(character),
      dressList(character),
      ...thisRunFooter(character),
    ]),
  ]);
}

const DRESS_TOTAL = 9;
const ALL_COLLECTED: ElementOptions = {
  className: "text-sm text-success",
  attrs: { role: "status" },
  text: "All nine dresses obtained.",
};
const COLLECTING_TIP: ElementOptions = {
  className: "text-sm text-base-content/70",
  text: "Tip: set Chapter 3 and Chapter 8 first, then one Chapter 9 clear can give all three. A choice only counts once its chapter is cleared.",
};

// The line under the count: done, or (only where the report allows it) the tip.
function summaryLine(report: DressReport): HTMLElement[] {
  if (report.ownedTotal === DRESS_TOTAL) return [el("div", { className: "basis-full" }, [el("p", ALL_COLLECTED)])];
  return report.tip ? [el("div", { className: "basis-full" }, [el("p", COLLECTING_TIP)])] : [];
}

// The file name, save time and chapter are the page shell's; this is the dresses' own summary.
// The count and the line under it talk about every character, so they show only when all three do.
function summaryHeader(report: DressReport): HTMLDivElement[] {
  if (!report.everyCharacter) return [];
  return [el("div", { className: "flex flex-wrap items-end justify-between gap-x-4 gap-y-1" }, [
    el("div", {}, [
      el("h2", { className: "text-xl font-semibold tracking-tight", text: `${String(report.ownedTotal)} of ${String(DRESS_TOTAL)} dresses collected` }),
    ]),
    ...summaryLine(report),
  ])];
}

// Before any character shows: a save is loaded, so not the no-save note, and
// nothing that names a later chapter or place. (The page offers the tab only
// once a card shows, so this is a fallback.)
const NOTHING_SHOWN = { className: "text-base-content/70", text: "Nothing to show for this save." } as const;

/** The dresses; before any character shows, a neutral line. */
export function renderReport(report: DressReport): HTMLElement[] {
  if (report.characters.length === 0) return [el("p", NOTHING_SHOWN)];
  return [
    ...summaryHeader(report),
    el("div", { className: "grid gap-4 md:grid-cols-3" }, report.characters.map((character) => characterCard(character))),
  ];
}

/** Shown before a save is loaded. */
export const renderEmptyState = (): HTMLParagraphElement[] =>
  [el("p", { className: "text-base-content/70", text: "Load a save to fill this tab." })];
