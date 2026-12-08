// Synthetic saves for tests: a zeroed slot save with chosen story flags set.
import { PROGRESS_FLAGS, SAVE_LAYOUT } from "../src/save-format.js";
import { CHAPTERS } from "../src/data/catalogue.js";

export const visited = (n) => PROGRESS_FLAGS.chapterVisitedFirst + n - 1;
export const started = (n) => PROGRESS_FLAGS.chapterStartedFirst + n - 1;
export const visitedUpTo = (n) => Array.from({ length: n }, (_, i) => visited(i + 1));

export function makeSave(flags = []) {
  const bytes = new Uint8Array(SAVE_LAYOUT.size);
  bytes.set(new TextEncoder().encode(SAVE_LAYOUT.magic), SAVE_LAYOUT.magicOffset);
  flags.forEach((flag) => { bytes[SAVE_LAYOUT.storyFlagsOffset + (flag >> 3)] |= 1 << (flag & 7); });
  return bytes;
}

// Every flag the catalogue reads: the most a save could ever reveal.
export const ALL_CATALOGUE_FLAGS = CHAPTERS.flatMap((chapter) =>
  chapter.entries.flatMap((entry) => [
    ...(entry.answers ?? []).flatMap((answer) => [...answer.flags, ...(answer.fallbackFlags ?? [])]),
    ...(entry.reachedWhen ?? []),
    ...(entry.requires ?? []),
    ...(entry.offeredWhen ?? []),
    ...(entry.doneWhen ?? []),
    ...(entry.missedWhen ?? []),
  ]));

// Chapter 3: all six odd jobs cleared (the precondition of Tifa's scene).
export const CH3_ALL_JOBS_CLEARED = [7019, 7020, 7021, 7022, 7023, 7024];
