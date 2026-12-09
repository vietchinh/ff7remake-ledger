// Pure functions over a slot save's bytes: validation, story flags and where
// the save is in the story. Every feature reads the save through these.
import { CHAPTER_COUNT, PROGRESS_FLAGS, SAVE_LAYOUT } from "./save-format.ts";

/** A file that is not a readable slot save; its message is shown as is. */
export class SaveFormatError extends Error {}

/**
 * Bytes that passed requireSlotSave: exactly SAVE_LAYOUT.size long with the
 * right magic and version, so every offset in SAVE_LAYOUT lies inside them.
 */
export type SlotSave = Uint8Array & { readonly slotSaveBrand: unique symbol };

/** Whether a story flag is set in the save being read. */
export type FlagTest = (flag: number) => boolean;

/** The little-endian uint32 at `offset` (the Uint8Array may be a view with a non-zero byteOffset). */
export const uint32At = (bytes: Uint8Array, offset: number): number =>
  new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, true);

/** The byte at `offset`; a RangeError past the end, which a SlotSave read at a SAVE_LAYOUT offset never reaches. */
const byteAt = (bytes: Uint8Array, offset: number): number =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint8(offset);

/** The same bytes, proven to be a slot save; throws SaveFormatError otherwise. */
export function requireSlotSave(bytes: Uint8Array): SlotSave {
  const { size, magic, magicOffset, versionOffset, version } = SAVE_LAYOUT;
  const found = String.fromCodePoint(...bytes.subarray(magicOffset, magicOffset + magic.length));
  if (found !== magic || bytes.length !== size) {
    throw new SaveFormatError(
      "This isn't an FF7 Remake Intergrade PC slot save. Choose an ff7remake0NN.sav file, " +
        "not ff7remakecommon.sav or ff7remakedevice.sav.",
    );
  }
  const foundVersion = uint32At(bytes, versionOffset);
  if (foundVersion !== version) {
    throw new SaveFormatError(
      `This save has format version ${String(foundVersion)}, but only version ${String(version)} (the current PC release) can be read. ` +
        "The game itself ignores the progress in saves of other versions.",
    );
  }
  return bytes as SlotSave;
}

/** Story flag n is bit n%8 of byte storyFlagsOffset + n/8 (the game's permanent flag bitfield). */
export function isStoryFlagSet(save: SlotSave, flag: number): boolean {
  return ((byteAt(save, SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)) >> (flag & 7)) & 1) === 1;
}

/** The save's story flags as a predicate, for code that also runs without a save. */
export const storyFlags = (save: SlotSave): FlagTest => (flag) => isStoryFlagSet(save, flag);

const CHAPTER_NUMBERS = Array.from({ length: CHAPTER_COUNT }, (_, index) => index + 1);

/** The chapter whose "chapter started" flag is set (right during Chapter Select replays too), or null. */
export const startedChapter = (isSet: FlagTest): number | null =>
  CHAPTER_NUMBERS.find((n) => isSet(PROGRESS_FLAGS.chapterStartedFirst + n - 1)) ?? null;

/** Permanent once the ending has been seen. */
export const isGameCleared = (isSet: FlagTest): boolean => isSet(PROGRESS_FLAGS.gameCleared);

const areaByte = (save: SlotSave): number => byteAt(save, SAVE_LAYOUT.areaOffset);

/**
 * Likely an INTERmission (Yuffie episode) save: no main-game chapter is being
 * played (every main-game save seen has one chapter-started flag set) and the
 * area byte is past the main game's.
 */
export function isIntermissionSave(save: SlotSave): boolean {
  return startedChapter(storyFlags(save)) === null && areaByte(save) >= SAVE_LAYOUT.firstIntermissionAreaByte;
}

/**
 * The chapter being played: its "chapter started" flag, else the area byte;
 * null when neither is a main-game chapter.
 */
export function currentChapter(save: SlotSave): number | null {
  const fromByte = areaByte(save) + 1;
  return startedChapter(storyFlags(save)) ?? (fromByte <= CHAPTER_COUNT ? fromByte : null);
}

/** "Chapter 10", "INTERmission", or null when the save is in neither. */
export function chapterLabel(save: SlotSave): string | null {
  if (isIntermissionSave(save)) return "INTERmission";
  const chapter = currentChapter(save);
  return chapter ? `Chapter ${String(chapter)}` : null;
}

/** What to tell the reader when a file can't be read. */
export function readErrorMessage(error: unknown): string {
  if (error instanceof SaveFormatError) return error.message;
  return `Couldn't read that file: ${error instanceof Error ? error.message : String(error)}`;
}
