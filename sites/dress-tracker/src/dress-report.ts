// Pure functions: save bytes in, plain report values out. No DOM, no I/O.
import { CHARACTERS, DRESS_SLOTS, SAVE_LAYOUT, SEEN_DRESS_FIRST_FLAG } from "./save-format.ts";
import type { Character, DressSlot, PerSlot } from "./save-format.ts";

export class SaveFormatError extends Error {}

declare const slotSaveBrand: unique symbol;
/** Bytes that passed requireSlotSave: the right size and magic, so every layout offset is in range. */
type SlotSave = Uint8Array & { readonly [slotSaveBrand]: true };

/** What this playthrough's current choice will give; "in-chapter" when no earlier choice decides it. */
export type Upcoming = "new" | "owned" | "undecided" | "in-chapter";

export interface CharacterReport extends Character {
  readonly owned: PerSlot<boolean>;
  readonly ownedCount: number;
  readonly upcomingSlot: DressSlot | null;
  readonly upcoming: Upcoming;
}

export interface DressReport {
  readonly chapter: number;
  readonly characters: readonly CharacterReport[];
  readonly ownedTotal: number;
}

function perSlot<T>(valueFor: (slot: DressSlot) => T): PerSlot<T> {
  return [valueFor(0), valueFor(1), valueFor(2)];
}

/** @returns the same bytes, proven to be a slot save */
function requireSlotSave(bytes: Uint8Array): SlotSave {
  const { size, magic, magicOffset } = SAVE_LAYOUT;
  const found = String.fromCodePoint(...bytes.subarray(magicOffset, magicOffset + magic.length));
  if (found !== magic || bytes.length !== size) {
    throw new SaveFormatError(
      "This isn't an FF7 Remake Intergrade PC slot save. Choose an ff7remake0NN.sav file, " +
        "not ff7remakecommon.sav or ff7remakedevice.sav.",
    );
  }
  return bytes as SlotSave;
}

/** Bytes past the end read as 0, so out-of-range flags count as unset. */
function isStoryFlagSet(bytes: Uint8Array, flag: number): boolean {
  const byte = bytes[SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)] ?? 0;
  return ((byte >> (flag & 7)) & 1) === 1;
}

export function seenDressFlag(column: number, slot: DressSlot): number {
  return SEEN_DRESS_FIRST_FLAG + 3 * slot + column;
}

/** Slot of the single set flag, or null when none (or, defensively, several) are set. */
export function selectedChoice(bytes: Uint8Array, choiceFlags: PerSlot<number>): DressSlot | null {
  const selected = DRESS_SLOTS.filter((slot) => isStoryFlagSet(bytes, choiceFlags[slot]));
  return selected.length === 1 ? (selected[0] ?? null) : null;
}

export function upcomingOutcome(owned: PerSlot<boolean>, upcomingSlot: DressSlot | null): Upcoming {
  if (upcomingSlot === null) return "undecided";
  return owned[upcomingSlot] ? "owned" : "new";
}

function characterReport(save: SlotSave, character: Character): CharacterReport {
  const owned = perSlot((slot) => isStoryFlagSet(save, seenDressFlag(character.column, slot)));
  const upcomingSlot = character.choiceFlags ? selectedChoice(save, character.choiceFlags) : null;
  return {
    ...character,
    owned,
    ownedCount: owned.filter(Boolean).length,
    upcomingSlot,
    upcoming: character.choiceFlags ? upcomingOutcome(owned, upcomingSlot) : "in-chapter",
  };
}

/** The chapter being played: its "chapter started" flag (right during Chapter Select replays too), else the area byte. */
function currentChapter(save: SlotSave): number {
  const { chapterStartedFirstFlag, chapterCount, areaOffset } = SAVE_LAYOUT;
  const chapters = Array.from({ length: chapterCount }, (_, index) => index + 1);
  // A slot save always holds areaOffset, so the ?? 0 never applies.
  const areaChapter = (save[areaOffset] ?? 0) + 1;
  return chapters.find((n) => isStoryFlagSet(save, chapterStartedFirstFlag + n - 1)) ?? areaChapter;
}

/** @param bytes raw contents of an ff7remake0NN.sav file */
export function buildDressReport(bytes: Uint8Array): DressReport {
  const save = requireSlotSave(bytes);
  const characters = CHARACTERS.map((character) => characterReport(save, character));
  return {
    chapter: currentChapter(save),
    characters,
    ownedTotal: characters.reduce((sum, c) => sum + c.ownedCount, 0),
  };
}
