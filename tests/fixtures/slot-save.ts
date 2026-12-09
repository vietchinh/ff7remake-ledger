// Synthetic slot saves for every feature's tests: a zeroed save of the right
// size with the magic, format version 7, an area byte and chosen story flags.
import { SAVE_LAYOUT } from "../../src/core/save-format.ts";

export interface SlotSaveContents {
  readonly flags?: readonly number[];
  /** Byte 0x28: chapter - 1 in most places (the chapter fallback). */
  readonly areaByte?: number;
}

export function makeSlotSave({ flags = [], areaByte = 0 }: SlotSaveContents = {}): Uint8Array {
  const bytes = new Uint8Array(SAVE_LAYOUT.size);
  bytes.set(new TextEncoder().encode(SAVE_LAYOUT.magic), SAVE_LAYOUT.magicOffset);
  new DataView(bytes.buffer).setUint32(SAVE_LAYOUT.versionOffset, SAVE_LAYOUT.version, true);
  bytes[SAVE_LAYOUT.areaOffset] = areaByte;
  // Story flag n is bit n%8 of byte storyFlagsOffset + n/8.
  flags.forEach((flag) => {
    const offset = SAVE_LAYOUT.storyFlagsOffset + (flag >> 3);
    bytes[offset] = (bytes[offset] ?? 0) | (1 << (flag & 7));
  });
  return bytes;
}
