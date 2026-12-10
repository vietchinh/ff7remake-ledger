// The spoiler gate: one rule, shared by every tab, for what the page may show.
// The reader picks a scope; the app builds a gate from it and the save's
// current chapter once per render, and each feature asks it about its items.
// The feature decides whether an item is *seen* (a scene played, a job
// finished, an item done, a dress owned); the gate decides whether it is shown,
// and how. Pure: no save, DOM or storage in here.
import type { ChapterNumber } from "./save-format.ts";

/**
 * What the page may show:
 * - "seen" (the default): chapters up to the current one, and in them only what
 *   the save has seen. Nothing missed is shown or hinted at.
 * - "missed": the same chapters, plus what was missed in them, marked.
 * - "all": every chapter and everything in it (spoilers).
 */
export type SpoilerScope = "seen" | "missed" | "all";

/** The scopes in the order the page offers them. */
export const SPOILER_SCOPES: readonly SpoilerScope[] = Object.freeze(["seen", "missed", "all"] as const);

/** A value built once per render and passed to the report builders. */
export interface SpoilerGate {
  readonly scope: SpoilerScope;
  /** The chapter cap under "seen" and "missed" (the current chapter); null shows no chapter. Ignored under "all". */
  readonly lastChapter: ChapterNumber | null;
}

/**
 * Where an item first appears: a main-game chapter, or outside the main story
 * ("intermission") or not known ("unknown"). Only "all" shows the last two.
 */
export type ItemChapter = ChapterNumber | "intermission" | "unknown";

export interface GatedItem {
  readonly chapter: ItemChapter;
  /** Decided by the feature: the save shows the player got to this item. */
  readonly seen: boolean;
}

/** Shown as seen, shown as missed (marked), or not shown at all. */
export type Visibility = "seen" | "missed" | "hidden";

/** The gate for a save's current chapter (null: none, or no save) and the reader's scope. */
export const spoilerGate = (currentChapter: ChapterNumber | null, scope: SpoilerScope): SpoilerGate =>
  ({ scope, lastChapter: currentChapter });

/** Whether anything of this chapter may show; for rows and groups that name their chapter. */
export function chapterShown(gate: SpoilerGate, chapter: ItemChapter): boolean {
  const withinCap = typeof chapter === "number" && gate.lastChapter !== null && chapter <= gate.lastChapter;
  return gate.scope === "all" || withinCap;
}

/** How one item shows under the gate. */
export function visibility(gate: SpoilerGate, { chapter, seen }: GatedItem): Visibility {
  if (!chapterShown(gate, chapter)) return "hidden";
  if (seen) return "seen";
  return gate.scope === "seen" ? "hidden" : "missed";
}

/** A piece of text that names a chapter's content ("or Chapter 15"), shown only with that chapter. */
export interface ChapterText {
  readonly chapter: ChapterNumber;
  readonly text: string;
}

/** Text that names no chapter beyond its item's (a string), or that does, split into chapter parts. */
export type GatedText = string | readonly ChapterText[];

/** The text the gate shows: the parts of shown chapters, joined (under "all", the whole text). */
export const shownText = (gate: SpoilerGate, text: GatedText): string =>
  (typeof text === "string" ? text : text.filter((part) => chapterShown(gate, part.chapter)).map((part) => part.text).join(""));

/** The items the gate shows, in order. */
export const shownItems = <Item>(gate: SpoilerGate, items: readonly Item[], gated: (item: Item) => GatedItem): Item[] =>
  items.filter((item) => visibility(gate, gated(item)) !== "hidden");
