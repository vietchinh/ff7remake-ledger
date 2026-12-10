// Builds DOM nodes from report values. Returns nodes; never touches the live page.
import { el, icon, type Child } from "../../core/dom.ts";
import { pad3, type EnemyItem, type EnemyRow, type EnemySkillItem, type EnemySkillsRow, type PlayLogItem, type PlayLogReport, type PlayLogRow, type RelatedTab, type Row } from "./report.ts";
import { BATTLE_LOG_ENTRIES, ENEMY_SKILL_PREREQUISITE, type BattleLogEntryId } from "./catalogue.ts";

const srOnly = (text: string): HTMLSpanElement => el("span", { className: "sr-only", text });

// The state is spoken as text: a title or aria-label on a plain span is not announced reliably.
function statusIcon(isDone: boolean): HTMLSpanElement {
  return isDone
    ? el("span", { className: "grid size-7 shrink-0 place-items-center rounded-full bg-success text-success-content" }, [icon("check", "size-4"), srOnly("Done: ")])
    : el("span", { className: "grid size-7 shrink-0 place-items-center rounded-full border-2 border-outline text-base-content/70" }, [icon("pending", "size-4"), srOnly("Missing: ")]);
}

// An SVG chevron (not daisyUI's border-drawn collapse-arrow) that turns over when
// its row (a .group) opens.
const chevron = (): HTMLSpanElement =>
  el("span", { className: "grid size-6 shrink-0 place-items-center text-base-content/80 transition-[rotate] duration-200 group-open:rotate-180" }, [icon("expand", "size-6")]);

// A Play Log row is a daisyUI collapse on a surface-container card, edged in the
// outline role, or in primary while it is open. On wide
// screens an opened row's header stays in its grid cell and its content opens
// as a full-width panel below that pair of rows (see .playlog-grid in app.css).
const ROW_CLASS = "group collapse min-w-0 border border-outline bg-base-200 open:border-primary";

// Its title: compact padding, the M3 state layer (on-surface at 8% hovered, 10%
// pressed, painted as a gradient so it stacks on the surface colour), and, while
// open, filled with the secondary container and pinned to the top so a long list can always be closed again (the Battle
// Log is 115 cards on a phone).
const ROW_TITLE_CLASS =
  "collapse-title min-h-0 rounded-box py-2 pe-4 " +
  "hover:bg-linear-to-r hover:from-base-content/8 hover:to-base-content/8 " +
  "active:bg-linear-to-r active:from-base-content/10 active:to-base-content/10 " +
  "group-open:sticky group-open:top-0 group-open:z-10 group-open:rounded-b-none group-open:bg-secondary group-open:text-secondary-content";

// "19/20" on screen, "19 of 20" to a screen reader.
function rowCount(done: number, total: number): HTMLSpanElement {
  return el("span", { className: `shrink-0 font-semibold tabular-nums ${done === total ? "text-success" : ""}` }, [
    String(done), srOnly(" of "), el("span", { text: "/", attrs: { "aria-hidden": "true" } }), String(total),
  ]);
}

function progressBar(done: number, total: number): HTMLProgressElement {
  return el("progress", {
    className: `progress h-1.5 ${done === total ? "progress-success" : "progress-primary"}`,
    attrs: { value: String(done), max: String(total), "aria-hidden": "true" },
  });
}

function rowSummary(row: PlayLogRow): HTMLElement {
  return el("summary", { className: `${ROW_TITLE_CLASS} flex flex-col gap-1.5` }, [
    el("div", { className: "flex items-center gap-3" }, [
      el("span", { className: "me-auto font-medium", text: row.label }),
      rowCount(row.done, row.total),
      chevron(),
    ]),
    progressBar(row.done, row.total),
  ]);
}

// Shown where a row or the Battle Log has nothing to list yet; it says nothing about what exists.
const nothingYet = (): HTMLParagraphElement => el("p", { className: "text-sm text-base-content/70", text: "Nothing here yet." });

// Short rows list every shown item with its status icon, its name and the lines below it.
const statusList = <Item>(items: readonly Item[], renderItem: (item: Item) => Node): HTMLElement =>
  (items.length === 0 ? nothingYet() : el("ul", { className: "list rounded-box border border-outline bg-base-100" }, items.map((item) => renderItem(item))));

function statusListItem(isDone: boolean, name: string, lines: readonly Child[]): HTMLLIElement {
  return el("li", { className: "list-row items-start py-2" }, [
    statusIcon(isDone),
    el("div", { className: "min-w-0" }, [el("div", { className: "font-medium", text: name }), ...lines]),
  ]);
}

function enemySkillItem(skill: EnemySkillItem): HTMLLIElement {
  return statusListItem(skill.done, skill.name, [
    el("div", { className: "text-xs text-base-content/70", text: skill.description }),
    skill.done ? "" : el("div", { className: "mt-1 text-xs text-base-content/80" }, [
      el("span", { className: "font-medium", text: "How to learn: " }), skill.howToLearn,
    ]),
  ]);
}

// How enemy skills are learned at all, below the skills shown (none shown: nothing to explain).
function enemySkillsDetails(row: EnemySkillsRow): HTMLDivElement {
  return el("div", { className: "flex flex-col gap-2" }, [
    statusList(row.items, enemySkillItem),
    ...(row.items.length > 0 ? [el("p", { className: "text-xs text-base-content/70", text: ENEMY_SKILL_PREREQUISITE })] : []),
  ]);
}

// One chip per area, like the separate rows of the in-game "Areas Encountered" list.
// daisyUI soft badges as M3 tonal chips (8dp corners), smaller than the name they belong to.
function areaChips(areas: readonly string[]): HTMLSpanElement {
  if (areas.length === 0) {
    return el("span", { className: "block text-xs text-base-content/70", text: "Area not listed in guides" });
  }
  return el("span", { className: "mt-1 block" }, [
    srOnly("Areas: "),
    el("ul", { className: "flex flex-wrap gap-1" },
      areas.map((area) => el("li", { className: "badge badge-sm badge-soft px-1.5 whitespace-nowrap", text: area }))),
  ]);
}

const paddedNumber = (number: number | null): string => (number ? pad3(number) : "");
const NUMBER_CLASS = "w-7 shrink-0 text-end text-xs tabular-nums text-base-content/70";

// Long lists read top-to-bottom in columns (not zig-zag across a grid) so the
// numbering and chapter order can be scanned down.
function missingList<Item>(items: readonly Item[], renderItem: (item: Item) => Node, columnsClass: string): HTMLUListElement {
  return el("ul", { className: `gap-x-8 text-sm ${columnsClass}` }, items.map((item) => renderItem(item)));
}

/** A long row's shown items, and whether every item of the row (shown or not) is done. */
interface LongRow<Item> {
  readonly items: readonly Item[];
  readonly complete: boolean;
}

// "N missing" above the list of the missing items shown; a "complete" line when
// the whole row is done; otherwise the done items shown (where missing ones
// are not shown), or a neutral line when there are none.
function missingDetails<Item extends { readonly done: boolean }>(
  { items, complete }: LongRow<Item>, renderList: (items: Item[]) => Node, footer: readonly Node[] = [],
): HTMLElement {
  const missing = items.filter((item) => !item.done);
  if (missing.length === 0) {
    if (complete) return el("p", { className: "text-sm text-success", text: "Complete. Nothing missing." });
    return items.length === 0 ? nothingYet() : el("div", { className: "flex flex-col gap-2" }, [renderList([...items]), ...footer]);
  }
  return el("div", { className: "flex flex-col gap-2" }, [
    el("p", { className: "text-sm font-medium text-base-content/80", text: `${String(missing.length)} missing` }),
    renderList(missing),
    ...footer,
  ]);
}

function missingEnemy(item: EnemyItem): HTMLLIElement {
  return el("li", { className: "flex break-inside-avoid items-baseline gap-2 pb-2", attrs: { title: item.key } }, [
    el("span", { className: NUMBER_CLASS, text: paddedNumber(item.number) }),
    el("span", { className: "min-w-0" }, [
      el("span", { className: "block", text: item.name }),
      areaChips(item.areas),
    ]),
  ]);
}

function missingEnemiesDetails(row: EnemyRow): HTMLElement {
  return missingDetails(row, (missing) => missingList(missing, missingEnemy, "@lg:columns-2 @3xl:columns-3"), [
    el("p", { className: "text-xs text-base-content/70", text: "Areas from GameWith's enemy list, cross-checked against in-game Enemy Intel screens." }),
  ]);
}

const SHORT_LABELS: Readonly<Record<BattleLogEntryId, string>> = {
  assessed: "Assessed", staggered: "Staggered", partCrippled: "Crippled",
  weaknessExploited: "Weakness", struckByLimitBreak: "Limit Break", skillLearned: "Skill",
};

// The Battle Log is a daisyUI table while its own box is at least 48rem wide
// (@3xl container). Narrower (@max-3xl), each row becomes one card:
//     number | name (+ areas)              defeated
//            | six achievements in a 3 x 2 grid, each with its label.
// The header row then stays for screen readers only.
const BATTLE_LOG = {
  scroll: "block rounded-box border border-outline bg-base-100 focus-visible:-outline-offset-3 @3xl:max-h-[28rem] @3xl:overflow-auto",
  head: "@max-3xl:sr-only",
  th: "text-xs font-medium text-base-content/80",
  row: "@max-3xl:grid @max-3xl:grid-cols-[2rem_1fr_1fr_1fr] @max-3xl:gap-x-2 @max-3xl:gap-y-1.5 @max-3xl:border-b @max-3xl:border-outline-variant @max-3xl:p-3 @max-3xl:last:border-b-0",
  num: "w-10 pt-2.5 align-top text-end text-xs tabular-nums text-base-content/70 @max-3xl:block @max-3xl:w-auto @max-3xl:border-0 @max-3xl:p-0 @max-3xl:pt-0.5",
  enemy: "min-w-64 align-top @max-3xl:col-[2/5] @max-3xl:row-start-1 @max-3xl:block @max-3xl:min-w-0 @max-3xl:border-0 @max-3xl:p-0",
  enemyName: "block font-medium @max-3xl:pe-24",
  defeated: "text-end align-top tabular-nums @max-3xl:col-start-4 @max-3xl:row-start-1 @max-3xl:block @max-3xl:justify-self-end @max-3xl:border-0 @max-3xl:p-0 @max-3xl:text-sm @max-3xl:whitespace-nowrap",
  defeatedLabel: "hidden text-xs text-base-content/70 @max-3xl:inline",
  stat: "text-center align-top @max-3xl:flex @max-3xl:items-center @max-3xl:gap-1.5 @max-3xl:border-0 @max-3xl:p-0 @max-3xl:text-start @max-3xl:text-xs @max-3xl:whitespace-nowrap",
  statFirstInLine: "@max-3xl:col-start-2",
  statMissing: "@max-3xl:text-base-content/70",
  label: "hidden @max-3xl:inline",
} as const;

// A check, or a daisyUI status dot for "not yet". The label beside it shows only
// in the card layout, which has no visible header row.
function tick(isAchieved: boolean, shortLabel: string, index: number): HTMLTableCellElement {
  const className = [BATTLE_LOG.stat, index % 3 === 0 ? BATTLE_LOG.statFirstInLine : "", isAchieved ? "" : BATTLE_LOG.statMissing].join(" ");
  return el("td", { className }, [
    isAchieved ? icon("check", "inline size-4 shrink-0 text-success") : el("span", { className: "status status-sm mx-1 bg-outline", attrs: { "aria-hidden": "true" } }),
    el("span", { className: BATTLE_LOG.label, text: shortLabel }),
    srOnly(isAchieved ? " yes" : " no"),
  ]);
}

function battleLogRow(item: EnemyItem): HTMLTableRowElement {
  const achieved = new Set(item.battleLog.achieved);
  return el("tr", { className: BATTLE_LOG.row, attrs: { title: item.key } }, [
    el("td", { className: BATTLE_LOG.num, text: paddedNumber(item.number) }),
    el("td", { className: BATTLE_LOG.enemy }, [
      el("span", { className: `${BATTLE_LOG.enemyName} ${item.done ? "" : "text-base-content/70"}`, text: item.name }),
      item.done ? "" : el("span", { className: "block text-xs text-base-content/70", text: "Not in Enemy Intel yet" }),
      areaChips(item.areas),
    ]),
    el("td", { className: BATTLE_LOG.defeated }, [String(item.battleLog.defeated), el("span", { className: BATTLE_LOG.defeatedLabel, text: " defeated" })]),
    ...BATTLE_LOG_ENTRIES.map((entry, index) => tick(achieved.has(entry.id), SHORT_LABELS[entry.id], index)),
  ]);
}

const battleLogBody = (items: readonly EnemyItem[]): HTMLTableSectionElement => el("tbody", {}, items.map((item) => battleLogRow(item)));

function battleLogTable(items: readonly EnemyItem[]): HTMLElement {
  if (items.length === 0) return nothingYet();
  const header = el("tr", {}, [
    el("th", { className: `${BATTLE_LOG.th} text-end`, text: "#" }), el("th", { className: BATTLE_LOG.th, text: "Enemy" }),
    el("th", { className: `${BATTLE_LOG.th} text-end`, text: "Defeated" }),
    ...BATTLE_LOG_ENTRIES.map((entry) => el("th", { className: `${BATTLE_LOG.th} text-center`, attrs: { title: entry.label } }, [SHORT_LABELS[entry.id]])),
  ]);
  // The scroll box is focusable so keyboard users can scroll it too.
  return el("div", { className: BATTLE_LOG.scroll, attrs: { tabindex: "0", role: "region", "aria-label": "Battle Log table" } }, [
    el("table", { className: "table table-sm table-pin-rows" }, [
      el("thead", { className: BATTLE_LOG.head }, [header]),
      battleLogBody(items),
    ]),
  ]);
}

const totalDefeated = (items: readonly EnemyItem[]): number => items.reduce((sum, item) => sum + item.battleLog.defeated, 0);

// Same two-line shape as rowSummary, with an empty strip where the progress
// bar would be, so every row in the grid is the same height.
function battleLogSummary(items: readonly EnemyItem[]): HTMLElement {
  return el("summary", { className: `${ROW_TITLE_CLASS} flex flex-col gap-1.5` }, [
    el("div", { className: "flex items-center gap-3" }, [
      el("span", { className: "me-auto font-medium", text: "Battle Log" }),
      el("span", { className: "text-sm tabular-nums text-base-content/80", text: `${totalDefeated(items).toLocaleString()} enemies defeated` }),
      chevron(),
    ]),
    el("span", { className: "block h-1.5", attrs: { "aria-hidden": "true" } }),
  ]);
}

/** Its own dropdown, separate from the Play Log rows (the game shows it per enemy in Enemy Intel). */
function battleLogSection(items: readonly EnemyItem[]): HTMLDetailsElement {
  return el("details", { className: ROW_CLASS }, [
    battleLogSummary(items),
    el("div", { className: "collapse-content @container" }, [battleLogTable(items)]),
  ]);
}

interface NoteOptions {
  /** False inside a note group, whose heading already is the note. */
  readonly showNote?: boolean;
}

// Secondary lines of an item: its group (chapter / character), and for one not
// done yet the game's own mastery condition for weapons and a cross-checked
// "how to get" hint.
function itemLines(item: PlayLogItem, { showNote = true }: NoteOptions = {}): Child[] {
  return [
    showNote && item.note ? el("span", { className: "text-xs text-base-content/70", text: item.note }) : "",
    !item.done && item.mastery ? el("span", { className: "block text-xs text-base-content/70", text: `Ability mastery: ${item.mastery}` }) : "",
    !item.done && item.hint ? el("span", { className: "block text-xs text-base-content/80", text: item.hint }) : "",
  ];
}

// Rows without numbers (manuscripts, simulator battles) get no empty number gutter.
function itemNumber(item: PlayLogItem): Child {
  return item.number ? el("span", { className: NUMBER_CLASS, text: item.number }) : "";
}

// Inside a note group (e.g. "Cloud") the note is the heading, so it isn't repeated per item.
// A done item is listed only where missing ones are not shown.
function missingItem(item: PlayLogItem, { showNote = true }: NoteOptions = {}): HTMLLIElement {
  return el("li", { className: "flex break-inside-avoid items-baseline gap-2 pb-2" }, [
    itemNumber(item),
    el("span", { className: "min-w-0" }, [el("span", { className: "me-2", text: item.name }), ...itemLines(item, { showNote })]),
  ]);
}

type NotedItem = PlayLogItem & { readonly note: string };

// Items sharing a note (the character, for manuscripts) are listed under it.
function noteGroup([note, items]: readonly [string, readonly NotedItem[]]): HTMLElement {
  return el("section", { className: "flex min-w-0 flex-col gap-1.5" }, [
    el("h3", { className: "text-sm font-semibold", text: `${note} (${String(items.length)})` }),
    el("ul", { className: "text-sm" }, items.map((item) => missingItem(item, { showNote: false }))),
  ]);
}

function missingItems(missing: readonly PlayLogItem[]): HTMLElement {
  if (missing.every((item): item is NotedItem => Boolean(item.note))) {
    // Notes are names and "Chapter N", never integer-like, so the groups keep first-seen order.
    return el("div", { className: "grid gap-x-8 gap-y-3 @2xl:grid-cols-2" }, [...Map.groupBy(missing, (item) => item.note)].map((group) => noteGroup(group)));
  }
  const hasLongLines = missing.some((item) => Boolean(item.hint) || Boolean(item.mastery));
  return missingList(missing, (item) => missingItem(item), hasLongLines ? "@2xl:columns-2" : "@lg:columns-2 @3xl:columns-3");
}

const shortListItem = (item: PlayLogItem): HTMLLIElement => statusListItem(item.done, item.name, item.done ? [] : itemLines(item));

// Short rows (dresses, resolutions) list every shown item with its status, like
// the enemy skills; long rows list only what is missing (by the game's count,
// so hiding items never turns a long row into a short one).
const SHORT_ROW_MAX = 4;

function itemsDetails(row: Row<string, PlayLogItem>): HTMLElement {
  return row.total <= SHORT_ROW_MAX ? statusList(row.items, shortListItem) : missingDetails(row, missingItems);
}

const isEnemyRow = (row: PlayLogRow): row is EnemyRow => row.id === "enemy-intel" || row.id === "enemies-assessed";

function rowDetails(row: PlayLogRow): HTMLElement {
  if (row.id === "enemy-skills") return enemySkillsDetails(row);
  if (isEnemyRow(row)) return missingEnemiesDetails(row);
  return itemsDetails(row);
}

interface TabLink {
  readonly href: string;
  readonly text: string;
}

// Rows another tab covers in depth link to it (the app's hash routes).
const TAB_LINKS: Readonly<Record<RelatedTab, TabLink>> = {
  outfits: { href: "#/outfits", text: "See the Outfits tab" },
  choices: { href: "#/choices", text: "See the Choices tab" },
};

const rowLinks = (row: PlayLogRow): TabLink[] => (row.related ? [TAB_LINKS[row.related]] : []);

const tabLink = ({ href, text }: TabLink): HTMLParagraphElement =>
  el("p", { className: "mt-2 text-sm" }, [el("a", { className: "link link-primary", text, attrs: { href } })]);

function rowDropdown(row: PlayLogRow): HTMLDetailsElement {
  return el("details", { className: ROW_CLASS }, [
    rowSummary(row),
    el("div", { className: "collapse-content @container" }, [rowDetails(row), ...rowLinks(row).map((link) => tabLink(link))]),
  ]);
}

/** The enemies of the Enemy Intel row, which the Battle Log lists. */
function battleLogItems(rows: readonly PlayLogRow[]): readonly EnemyItem[] {
  const enemyIntel = rows.find((row): row is EnemyRow => row.id === "enemy-intel");
  if (enemyIntel === undefined) throw new TypeError("A main-game report always has the Enemy Intel row.");
  return enemyIntel.items;
}

// The Play Log rows, with the Battle Log dropdown placed after the two enemy rows.
function playLogSections(rows: readonly PlayLogRow[]): HTMLDetailsElement[] {
  return rows.flatMap((row) => (row.id === "enemies-assessed" ? [rowDropdown(row), battleLogSection(battleLogItems(rows))] : [rowDropdown(row)]));
}

// Shown instead of rows: the INTERmission Play Log counts other things (Fort
// Condor, Happy Turtle flyers, Yuffie's manuscripts), which aren't decoded yet.
function intermissionNotice(): HTMLDivElement {
  return el("div", { className: "alert alert-info alert-soft items-start", attrs: { role: "status" } }, [
    icon("info", "size-6 shrink-0 text-info"),
    el("span", {}, [
      el("span", { className: "block font-medium", text: "INTERmission saves aren't supported yet." }),
      "This looks like a save from Yuffie's INTERmission episode, whose Play Log counts different things. " +
        "Choose a save from the main story to see its Play Log.",
    ]),
  ]);
}

/** The Play Log; the file name, save time and chapter are the page shell's. */
export function renderReport(report: PlayLogReport): Child[] {
  return [
    report.story === "intermission" ? intermissionNotice() : el("div", { className: "playlog-grid grid items-start gap-2 lg:grid-cols-2" }, playLogSections(report.rows)),
  ];
}

/** Shown before a save is loaded. */
export const renderEmptyState = (): Child[] => [el("p", { className: "text-base-content/70", text: "Load a save to see its Play Log and what's still missing." })];
