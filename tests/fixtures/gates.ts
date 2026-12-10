// Spoiler gates for tests: the one the app builds for a save, and "all".
import { currentChapter, isGameCleared, storyFlags, type SlotSave } from "../../src/core/save.ts";
import { spoilerGate, type SpoilerGate, type SpoilerScope } from "../../src/core/spoiler-gate.ts";

/** The gate the page builds for this save and scope. */
export const gateFor = (save: SlotSave, scope: SpoilerScope): SpoilerGate => spoilerGate(currentChapter(save), scope, isGameCleared(storyFlags(save)));

/** "all": every chapter and item, as every tab showed before the gate (spoilers). */
export const EVERYTHING: SpoilerGate = spoilerGate(null, "all", false);
