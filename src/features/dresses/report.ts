// Pure functions: a validated SlotSave and the spoiler gate in, plain report
// values out. No DOM, no I/O.
//
// Spoilers: an owned dress is seen. Nothing about dresses shows before the gate
// shows Chapter 9, where they are first seen; within it, the gate decides
// which dresses show. A character is seen once they own a dress, so under
// "seen" only those characters show, without what is still undecided or
// missing. The owned total is the game's, over all nine dresses.
import { DRESS_CHAPTER } from "../../core/save-format.ts";
import { seenDressFlag, storyFlags, type FlagTest, type SlotSave } from "../../core/save.ts";
import { chapterShown, isShown, shownItems, type SpoilerGate } from "../../core/spoiler-gate.ts";
import { CHARACTERS, DRESS_SLOTS } from "./catalogue.ts";
import type { Character, DressSlot, PerSlot } from "./catalogue.ts";

/** What this playthrough's current choice will give; "in-chapter" when no earlier choice decides it. */
export type Upcoming = "new" | "owned" | "undecided" | "in-chapter";

export interface CharacterReport extends Character {
  readonly owned: PerSlot<boolean>;
  readonly ownedCount: number;
  /** The dresses the gate shows, in slot order. */
  readonly shownSlots: readonly DressSlot[];
  readonly upcomingSlot: DressSlot | null;
  readonly upcoming: Upcoming;
  /** The gate shows what this character hasn't got yet: what decides the dress, and this run's outcome whatever it is. */
  readonly showsMissing: boolean;
}

export interface DressReport {
  /** Only the characters the gate shows. */
  readonly characters: readonly CharacterReport[];
  /** Every character shows, so the page may talk about all of them (the "N of 9" count). */
  readonly everyCharacter: boolean;
  /** The game's count, over all nine dresses. */
  readonly ownedTotal: number;
  /** The Chapter Select tip may show: it needs a cleared game, and it is about what is still missing. */
  readonly tip: boolean;
}

function perSlot<T>(valueFor: (slot: DressSlot) => T): PerSlot<T> {
  return [valueFor(0), valueFor(1), valueFor(2)];
}

/** Slot of the single set flag, or null when none (or, defensively, several) are set. */
export function selectedChoice(isSet: FlagTest, choiceFlags: PerSlot<number>): DressSlot | null {
  const selected = DRESS_SLOTS.filter((slot) => isSet(choiceFlags[slot]));
  return selected.length === 1 ? (selected[0] ?? null) : null;
}

export function upcomingOutcome(owned: PerSlot<boolean>, upcomingSlot: DressSlot | null): Upcoming {
  if (upcomingSlot === null) return "undecided";
  return owned[upcomingSlot] ? "owned" : "new";
}

function characterReport(isSet: FlagTest, gate: SpoilerGate, character: Character): CharacterReport {
  const owned = perSlot((slot) => isSet(seenDressFlag(character.column, slot)));
  const upcomingSlot = character.choiceFlags ? selectedChoice(isSet, character.choiceFlags) : null;
  return {
    ...character,
    owned,
    ownedCount: owned.filter(Boolean).length,
    shownSlots: shownItems(gate, DRESS_SLOTS, (slot) => ({ chapter: DRESS_CHAPTER, seen: owned[slot] })),
    upcomingSlot,
    upcoming: character.choiceFlags ? upcomingOutcome(owned, upcomingSlot) : "in-chapter",
    showsMissing: isShown(gate, { chapter: DRESS_CHAPTER, seen: false }),
  };
}

/** Whether the gate shows this character's card: from Chapter 9, and under "seen" once they own a dress. */
const cardShown = (gate: SpoilerGate, character: CharacterReport): boolean =>
  isShown(gate, { chapter: DRESS_CHAPTER, seen: character.ownedCount > 0 });

export function buildDressReport(save: SlotSave, gate: SpoilerGate): DressReport {
  const isSet = storyFlags(save);
  const characters = CHARACTERS.map((character) => characterReport(isSet, gate, character));
  const shown = characters.filter((character) => cardShown(gate, character));
  return {
    characters: shown,
    everyCharacter: shown.length === characters.length,
    ownedTotal: characters.reduce((sum, c) => sum + c.ownedCount, 0),
    tip: isShown(gate, { chapter: DRESS_CHAPTER, seen: false, requiresClear: true }),
  };
}

/**
 * Whether the page offers the Outfits tab at all: once the gate shows a card
 * for the save; without a save, only where the gate shows Chapter 9 ("all").
 */
export const dressesShown = (save: SlotSave | null, gate: SpoilerGate): boolean =>
  (save ? buildDressReport(save, gate).characters.length > 0 : chapterShown(gate, DRESS_CHAPTER));
