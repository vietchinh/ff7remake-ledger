// Pure functions: a validated SlotSave and the spoiler gate in, plain report
// values out. No DOM, no I/O.
//
// Spoilers: an owned dress is seen. A character shows only once the gate
// shows the chapter that decides their dress (none of them, no name or hint,
// before that); within it, the gate decides which dresses show. The owned
// total is the game's, over all nine dresses.
import { seenDressFlag, storyFlags, type FlagTest, type SlotSave } from "../../core/save.ts";
import { chapterShown, visibility, type SpoilerGate } from "../../core/spoiler-gate.ts";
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
}

export interface DressReport {
  /** Only the characters the gate shows. */
  readonly characters: readonly CharacterReport[];
  /** Every character shows, so the page may talk about all of them. */
  readonly everyCharacter: boolean;
  /** The game's count, over all nine dresses. */
  readonly ownedTotal: number;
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
    shownSlots: DRESS_SLOTS.filter((slot) => visibility(gate, { chapter: character.chapter, seen: owned[slot] }) !== "hidden"),
    upcomingSlot,
    upcoming: character.choiceFlags ? upcomingOutcome(owned, upcomingSlot) : "in-chapter",
  };
}

export function buildDressReport(save: SlotSave, gate: SpoilerGate): DressReport {
  const isSet = storyFlags(save);
  const characters = CHARACTERS.map((character) => characterReport(isSet, gate, character));
  const shown = characters.filter((character) => chapterShown(gate, character.chapter));
  return {
    characters: shown,
    everyCharacter: shown.length === characters.length,
    ownedTotal: characters.reduce((sum, c) => sum + c.ownedCount, 0),
  };
}
