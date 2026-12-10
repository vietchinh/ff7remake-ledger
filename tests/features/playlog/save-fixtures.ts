// Synthetic saves for the Play Log's tests: a save in a given chapter, cleared
// or not, with nothing or everything done.
import { CHAPTER_NUMBERS, PROGRESS_FLAGS, type ChapterNumber } from "../../../src/core/save-format.ts";
import { requireSlotSave, type SlotSave } from "../../../src/core/save.ts";
import { ENEMY_SKILLS, PLAYLOG_LAYOUT } from "../../../src/features/playlog/catalogue.ts";
import { ENEMY_BOOK } from "../../../src/features/playlog/data/enemy-book.ts";
import { MANUSCRIPTS } from "../../../src/features/playlog/data/manuscripts.ts";
import { MUSIC_DISCS } from "../../../src/features/playlog/data/music-discs.ts";
import { makeSlotSave } from "../../fixtures/slot-save.ts";

export const started = (n: ChapterNumber): number => PROGRESS_FLAGS.chapterStartedFirst + n - 1;
const STARTED_FLAGS = new Set(CHAPTER_NUMBERS.map((n) => started(n)));
const EVERY_OTHER_FLAG = Array.from({ length: 0x800 * 8 }, (_, flag) => flag).filter((flag) => !STARTED_FLAGS.has(flag) && flag !== PROGRESS_FLAGS.gameCleared);

export interface SaveContents {
  readonly chapter: ChapterNumber;
  readonly cleared?: boolean;
  /** Every story flag, item, enemy bit and skill set: every Play Log item done. */
  readonly everythingDone?: boolean;
}

// A synthetic slot save in `chapter`, with nothing or everything done.
export function makeSave({ chapter, cleared = false, everythingDone = false }: SaveContents): SlotSave {
  const flags = [started(chapter), ...(cleared ? [PROGRESS_FLAGS.gameCleared] : []), ...(everythingDone ? EVERY_OTHER_FLAG : [])];
  const bytes = makeSlotSave({ flags, areaByte: chapter - 1 });
  if (!everythingDone) return requireSlotSave(bytes);
  const view = new DataView(bytes.buffer);
  const L = PLAYLOG_LAYOUT;
  [...MANUSCRIPTS.map(([id]) => id), ...MUSIC_DISCS.map(([id]) => id)].forEach((id, i) => {
    view.setUint32(L.inventoryOffset + i * L.inventoryEntrySize + 8, id, true);
    view.setUint32(L.inventoryOffset + i * L.inventoryEntrySize + 12, 1, true);
  });
  ENEMY_SKILLS.forEach(({ id }, i) => { view.setUint32(L.learnedSkillsOffset + i * 4, id, true); });
  ENEMY_BOOK.forEach(([, index]) => {
    view.setUint32(L.enemyRecordsOffset + index * L.enemyRecordSize, 0x7f_ff_ff, true);
    view.setUint32(L.enemyRecordsOffset + index * L.enemyRecordSize + 4, 1, true);
  });
  return requireSlotSave(bytes);
}

