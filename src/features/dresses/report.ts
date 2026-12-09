// Pure functions: save bytes in, plain report values out. No DOM, no I/O.
import { requireSlotSave, storyFlags, type FlagTest } from "../../core/save.ts";
import { CHARACTERS, DRESS_SLOTS, SEEN_DRESS_FIRST_FLAG } from "./catalogue.ts";
import type { Character, DressSlot, PerSlot } from "./catalogue.ts";

/** What this playthrough's current choice will give; "in-chapter" when no earlier choice decides it. */
export type Upcoming = "new" | "owned" | "undecided" | "in-chapter";

export interface CharacterReport extends Character {
  readonly owned: PerSlot<boolean>;
  readonly ownedCount: number;
  readonly upcomingSlot: DressSlot | null;
  readonly upcoming: Upcoming;
}

export interface DressReport {
  readonly characters: readonly CharacterReport[];
  readonly ownedTotal: number;
}

function perSlot<T>(valueFor: (slot: DressSlot) => T): PerSlot<T> {
  return [valueFor(0), valueFor(1), valueFor(2)];
}

export function seenDressFlag(column: number, slot: DressSlot): number {
  return SEEN_DRESS_FIRST_FLAG + 3 * slot + column;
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

function characterReport(isSet: FlagTest, character: Character): CharacterReport {
  const owned = perSlot((slot) => isSet(seenDressFlag(character.column, slot)));
  const upcomingSlot = character.choiceFlags ? selectedChoice(isSet, character.choiceFlags) : null;
  return {
    ...character,
    owned,
    ownedCount: owned.filter(Boolean).length,
    upcomingSlot,
    upcoming: character.choiceFlags ? upcomingOutcome(owned, upcomingSlot) : "in-chapter",
  };
}

/** @param bytes raw contents of an ff7remake0NN.sav file */
export function buildDressReport(bytes: Uint8Array): DressReport {
  const isSet = storyFlags(requireSlotSave(bytes));
  const characters = CHARACTERS.map((character) => characterReport(isSet, character));
  return {
    characters,
    ownedTotal: characters.reduce((sum, c) => sum + c.ownedCount, 0),
  };
}
