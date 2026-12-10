// The spoiler gate: one rule, shared by every tab, for what the page may show.
// The reader picks a scope; the app builds a gate from it, the save's current
// chapter and whether the game is cleared once per render, and each feature
// asks it about its items.
// The feature decides whether an item is *seen* (a scene played, a job
// finished, an item done, a dress owned); the gate decides whether it is
// shown. A shown item that is not seen is missed, and the views mark it. Pure:
// no save, DOM or storage in here.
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
  /**
   * The chapter cap under "seen" and "missed" (the current chapter). Null (no
   * save, an INTERmission save, no readable chapter) counts as cap 0: it shows
   * no chapter, with no special case anywhere. Ignored under "all".
   */
  readonly lastChapter: ChapterNumber | null;
  /** The ending has been seen, so what needs a clear (Hard, the post-game) may show under "seen" and "missed". Ignored under "all". */
  readonly cleared: boolean;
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
  /** Only a cleared game can have it (Hard mode, the post-game): under "seen" and "missed" it also needs the clear. */
  readonly requiresClear?: boolean;
}

/** The gate for a save's current chapter (null: none, or no save), the reader's scope and whether the game is cleared. */
export const spoilerGate = (currentChapter: ChapterNumber | null, scope: SpoilerScope, cleared: boolean): SpoilerGate =>
  ({ scope, lastChapter: currentChapter, cleared });

/** Whether anything of this chapter may show; for rows and groups that name their chapter. */
export function chapterShown(gate: SpoilerGate, chapter: ItemChapter): boolean {
  const cap = gate.lastChapter ?? 0;
  return gate.scope === "all" || (typeof chapter === "number" && chapter <= cap);
}

/** Whether what needs a clear may show: always under "all", else only on a cleared save (the chapter cap still applies). */
export const clearShown = (gate: SpoilerGate, requiresClear = false): boolean =>
  !requiresClear || gate.scope === "all" || gate.cleared;

// Within the cap, and cleared if it needs that: an item or a text part.
const withinGate = (gate: SpoilerGate, { chapter, requiresClear }: Pick<GatedItem, "chapter" | "requiresClear">): boolean =>
  chapterShown(gate, chapter) && clearShown(gate, requiresClear);

/** Whether one item shows: within the cap, cleared if it needs that, and seen unless the scope adds what was missed. */
export const isShown = (gate: SpoilerGate, item: GatedItem): boolean => withinGate(gate, item) && (item.seen || gate.scope !== "seen");

/** A piece of text that names a chapter's content ("or Chapter 15"), shown only with that chapter (and a clear, if it needs one). */
export interface ChapterText {
  readonly chapter: ChapterNumber;
  readonly text: string;
  readonly requiresClear?: boolean;
}

/** Text that names no chapter beyond its item's (a string), or that does, split into chapter parts. */
export type GatedText = string | readonly ChapterText[];

/** The text the gate shows: the parts of shown chapters, joined (under "all", the whole text). */
export const shownText = (gate: SpoilerGate, text: GatedText): string =>
  (typeof text === "string" ? text : text.filter((part) => withinGate(gate, part)).map((part) => part.text).join(""));

/** The items the gate shows, in order. */
export const shownItems = <Item>(gate: SpoilerGate, items: readonly Item[], gated: (item: Item) => GatedItem): Item[] =>
  items.filter((item) => isShown(gate, gated(item)));
