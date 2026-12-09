// Pure functions: save bytes in, plain report values out. No DOM, no I/O.
import { CHARACTERS, DRESS_SLOTS, SAVE_LAYOUT, SEEN_DRESS_FIRST_FLAG } from "./save-format.js";

export class SaveFormatError extends Error {}

/** @param {Uint8Array} bytes @returns {Uint8Array} the same bytes, proven to be a slot save */
export function requireSlotSave(bytes) {
  const { size, magic, magicOffset } = SAVE_LAYOUT;
  const found = String.fromCharCode(...bytes.subarray(magicOffset, magicOffset + magic.length));
  if (bytes.length !== size || found !== magic) {
    throw new SaveFormatError(
      "This isn't an FF7 Remake Intergrade PC slot save. Choose an ff7remake0NN.sav file, " +
        "not ff7remakecommon.sav or ff7remakedevice.sav.",
    );
  }
  return bytes;
}

export function isStoryFlagSet(bytes, flag) {
  return ((bytes[SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)] >> (flag & 7)) & 1) === 1;
}

export function seenDressFlag(column, slot) {
  return SEEN_DRESS_FIRST_FLAG + 3 * slot + column;
}

export function ownedDressSlots(bytes, column) {
  return DRESS_SLOTS.map((slot) => isStoryFlagSet(bytes, seenDressFlag(column, slot)));
}

/** Index of the single set flag, or null when none (or, defensively, several) are set. */
export function selectedChoice(bytes, choiceFlags) {
  const selected = choiceFlags.filter((flag) => isStoryFlagSet(bytes, flag));
  return selected.length === 1 ? choiceFlags.indexOf(selected[0]) : null;
}

/** "new" | "owned" | "undecided": what this playthrough's current choice will give. */
export function upcomingOutcome(owned, upcomingSlot) {
  if (upcomingSlot === null) return "undecided";
  return owned[upcomingSlot] ? "owned" : "new";
}

function characterReport(bytes, character) {
  const owned = ownedDressSlots(bytes, character.column);
  const upcomingSlot = character.choiceFlags ? selectedChoice(bytes, character.choiceFlags) : null;
  return {
    ...character,
    owned,
    ownedCount: owned.filter(Boolean).length,
    upcomingSlot,
    upcoming: character.choiceFlags ? upcomingOutcome(owned, upcomingSlot) : "in-chapter",
  };
}

/** The chapter being played: its "chapter started" flag (right during Chapter Select replays too), else the area byte. */
export function currentChapter(bytes) {
  const { chapterStartedFirstFlag, chapterCount, areaOffset } = SAVE_LAYOUT;
  const chapters = Array.from({ length: chapterCount }, (_, i) => i + 1);
  return chapters.find((n) => isStoryFlagSet(bytes, chapterStartedFirstFlag + n - 1)) ?? bytes[areaOffset] + 1;
}

/** @param {Uint8Array} bytes raw contents of an ff7remake0NN.sav file */
export function buildDressReport(bytes) {
  const save = requireSlotSave(bytes);
  const characters = CHARACTERS.map((character) => characterReport(save, character));
  return {
    chapter: currentChapter(save),
    characters,
    ownedTotal: characters.reduce((sum, c) => sum + c.ownedCount, 0),
  };
}

export function missingDresses(report) {
  return report.characters.flatMap((character) =>
    DRESS_SLOTS.filter((slot) => !character.owned[slot]).map((slot) => ({
      character: character.name,
      dress: character.dresses[slot],
    })),
  );
}
