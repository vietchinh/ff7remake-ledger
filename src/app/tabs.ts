// What the page shell shows: which tab a hash selects, the loaded save's
// summary line and each tab's content. Builds detached nodes; never touches
// the live page (main.ts does that).
import { el, type Child } from "../core/dom.ts";
import type { SlotSave } from "../core/save.ts";
import type { FileInfo } from "./file-info.ts";
import { buildChoiceReport, buildFullMap } from "../features/choices/report.ts";
import { renderEmptyState as choicesEmptyState, renderReport as renderChoices, type Layout } from "../features/choices/view.ts";
import { buildDressReport } from "../features/dresses/report.ts";
import { renderEmptyState as dressesEmptyState, renderReport as renderDresses } from "../features/dresses/view.ts";
import { buildPlayLogReport } from "../features/playlog/report.ts";
import { renderEmptyState as playLogEmptyState, renderReport as renderPlayLog } from "../features/playlog/view.ts";

/** The display switches; for now only the Choices tab reads them. */
export interface Settings {
  /** The spoiler switch: show chapters the save hasn't reached. */
  readonly showAll: boolean;
  readonly layout: Layout;
}

/** "ff7remake011.sav · saved 10 Dec 2026, 14:05" and the chapter badge. */
export function saveSummary(file: FileInfo, chapter: string | null): Child[] {
  return [
    el("p", { className: "text-sm text-base-content/70" }, [
      el("span", { className: "font-medium text-base-content", text: file.name }),
      ` · saved ${file.modifiedText}`,
    ]),
    ...(chapter ? [el("span", { className: "badge badge-secondary", text: chapter })] : []),
  ];
}

// Without a save the spoiler switch alone decides whether Choices shows its full map.
function choicesTab(save: SlotSave | null, { showAll, layout }: Settings): Child[] {
  if (save) return renderChoices(buildChoiceReport(save, { showAll }), { layout });
  return showAll ? renderChoices(buildFullMap(), { layout }) : choicesEmptyState();
}

// The route table: each tab's content for the loaded save, or its empty state
// (null: no save yet). Its keys are the hash routes, in the nav's order.
const TAB_CONTENT = {
  playlog: (save: SlotSave | null): Child[] => (save ? renderPlayLog(buildPlayLogReport(save)) : playLogEmptyState()),
  choices: choicesTab,
  // features/dresses: called "Outfits" on the page so the tab name gives nothing away.
  outfits: (save: SlotSave | null): Child[] => (save ? renderDresses(buildDressReport(save)) : dressesEmptyState()),
} as const;

export type Tab = keyof typeof TAB_CONTENT;

const isTab = (name: string): name is Tab => Object.hasOwn(TAB_CONTENT, name);

/** "#/choices" selects Choices; anything else (no hash, an unknown route) the Play Log. */
export function tabFromHash(hash: string): Tab {
  const name = hash.replace(/^#\//, "");
  return isTab(name) ? name : "playlog";
}

/** One tab's content for the loaded save, or its empty state (null: no save yet). */
export const renderTab = (tab: Tab, save: SlotSave | null, settings: Settings): Child[] => TAB_CONTENT[tab](save, settings);
