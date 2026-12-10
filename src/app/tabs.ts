// What the page shell shows: which tab a hash selects, the loaded save's
// summary line and each tab's content. Builds detached nodes; never touches
// the live page (main.ts does that).
import { el, icon, type Child } from "../core/dom.ts";
import { currentChapter, isGameCleared, storyFlags, type SlotSave } from "../core/save.ts";
import { spoilerGate, type SpoilerGate, type SpoilerScope } from "../core/spoiler-gate.ts";
import type { FileInfo } from "./file-info.ts";
import { buildChoiceReport, buildFullMap } from "../features/choices/report.ts";
import { renderEmptyState as choicesEmptyState, renderReport as renderChoices, type Layout } from "../features/choices/view.ts";
import { buildDressReport } from "../features/dresses/report.ts";
import { renderEmptyState as dressesEmptyState, renderReport as renderDresses } from "../features/dresses/view.ts";
import { buildPlayLogReport } from "../features/playlog/report.ts";
import { renderEmptyState as playLogEmptyState, renderReport as renderPlayLog } from "../features/playlog/view.ts";

/** The display controls. */
export interface Settings {
  /** What every tab may show (see core/spoiler-gate.ts). */
  readonly spoilerScope: SpoilerScope;
  /** The Choices tab's layout. */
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

/** What a tab is drawn from: the loaded save (null: none yet), the gate built for it, and the Choices layout. */
interface TabInput {
  readonly save: SlotSave | null;
  readonly gate: SpoilerGate;
  readonly layout: Layout;
}

// Without a save, only "Everything" shows Choices' full map.
function choicesTab({ save, gate, layout }: TabInput): Child[] {
  if (save) return renderChoices(buildChoiceReport(save, gate), { layout });
  return gate.scope === "all" ? renderChoices(buildFullMap(), { layout }) : choicesEmptyState();
}

// The route table: each tab's content for the loaded save, or its empty state
// (null: no save yet). Its keys are the hash routes, in the nav's order.
const TAB_CONTENT = {
  playlog: ({ save, gate }: TabInput): Child[] => (save ? renderPlayLog(buildPlayLogReport(save, gate)) : playLogEmptyState()),
  choices: choicesTab,
  // features/dresses: called "Outfits" on the page so the tab name gives nothing away.
  outfits: ({ save, gate }: TabInput): Child[] => (save ? renderDresses(buildDressReport(save, gate)) : dressesEmptyState()),
} as const;

export type Tab = keyof typeof TAB_CONTENT;

const isTab = (name: string): name is Tab => Object.hasOwn(TAB_CONTENT, name);

/** "#/choices" selects Choices; anything else (no hash, an unknown route) the Play Log. */
export function tabFromHash(hash: string): Tab {
  const name = hash.replace(/^#\//, "");
  return isTab(name) ? name : "playlog";
}

// Shown instead of any tab's content for a save with no main-game chapter: an
// INTERmission save counts other things (Fort Condor, Happy Turtle flyers,
// Yuffie's manuscripts), which aren't decoded yet, and its flags would give
// the main-game tabs wrong marks.
function unsupportedSaveNotice(): HTMLDivElement {
  return el("div", { className: "alert alert-info alert-soft items-start", attrs: { role: "status" } }, [
    icon("info", "size-6 shrink-0 text-info"),
    el("span", {}, [
      el("span", { className: "block font-medium", text: "INTERmission saves aren't supported yet." }),
      "This looks like a save from Yuffie's INTERmission episode, whose Play Log counts different things. " +
        "Choose a save from the main story to see its Play Log.",
    ]),
  ]);
}

/**
 * One tab's content for the loaded save, or its empty state (null: no save
 * yet); a save with no main-game chapter gets the same notice on every tab,
 * under every scope. The spoiler gate is built here, once per render, from the
 * save's current chapter, whether the game is cleared and the reader's scope.
 */
export function renderTab(tab: Tab, save: SlotSave | null, { spoilerScope, layout }: Settings): Child[] {
  if (save && currentChapter(save) === null) return [unsupportedSaveNotice()];
  const gate = save ? spoilerGate(currentChapter(save), spoilerScope, isGameCleared(storyFlags(save))) : spoilerGate(null, spoilerScope, false);
  return TAB_CONTENT[tab]({ save, gate, layout });
}
