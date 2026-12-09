// What the page shell shows: which tab a hash selects, the loaded save's
// summary line and each tab's content. Builds detached nodes; never touches
// the live page (main.ts does that).
import { el, type Child } from "../core/dom.ts";
import type { FileInfo } from "../core/file-info.ts";
import type { SlotSave } from "../core/save.ts";
import { buildChoiceReport, buildFullMap } from "../features/choices/report.ts";
import { renderEmptyState as choicesEmptyState, renderReport as renderChoices, type Layout } from "../features/choices/view.ts";
import { buildDressReport } from "../features/dresses/report.ts";
import { renderEmptyState as dressesEmptyState, renderReport as renderDresses } from "../features/dresses/view.ts";
import { buildPlayLogReport } from "../features/playlog/report.ts";
import { renderEmptyState as playLogEmptyState, renderReport as renderPlayLog } from "../features/playlog/view.ts";

export const TABS = ["playlog", "choices", "outfits"] as const;
export type Tab = (typeof TABS)[number];

/** The display switches; for now only the Choices tab reads them. */
export interface Settings {
  /** The spoiler switch: show chapters the save hasn't reached. */
  readonly showAll: boolean;
  readonly layout: Layout;
}

const isTab = (name: string): name is Tab => (TABS as readonly string[]).includes(name);

/** "#/choices" selects Choices; anything else (no hash, an unknown route) the Play Log. */
export function tabFromHash(hash: string): Tab {
  const name = hash.replace(/^#\//, "");
  return isTab(name) ? name : "playlog";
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

/** One tab's content for the loaded save, or its empty state (null: no save yet). */
export function renderTab(tab: Tab, save: SlotSave | null, settings: Settings): Child[] {
  switch (tab) {
    case "playlog": {
      return save ? renderPlayLog(buildPlayLogReport(save)) : playLogEmptyState();
    }
    case "outfits": {
      return save ? renderDresses(buildDressReport(save)) : dressesEmptyState();
    }
    case "choices": {
      return choicesTab(save, settings);
    }
  }
}
