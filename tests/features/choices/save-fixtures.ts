// Synthetic saves for tests: a zeroed slot save with chosen story flags set,
// and small typed lookups into the catalogue and the report.
import assert from "node:assert/strict";
import { PROGRESS_FLAGS } from "../../../src/core/save-format.ts";
import { CHAPTERS, type Entry, type Flag } from "../../../src/features/choices/catalogue.ts";
import { buildChoiceReport, type ChoiceReport, type ChoiceEntryReport, type EntryReport, type TaskEntryReport } from "../../../src/features/choices/report.ts";
import type { SpoilerScope } from "../../../src/core/spoiler-gate.ts";
import { gateFor } from "../../fixtures/gates.ts";
import { requireSlotSave, storyFlags, type FlagTest, type SlotSave } from "../../../src/core/save.ts";
import { makeSlotSave } from "../../fixtures/slot-save.ts";

export const visited = (n: number): Flag => PROGRESS_FLAGS.chapterVisitedFirst + n - 1;
export const started = (n: number): Flag => PROGRESS_FLAGS.chapterStartedFirst + n - 1;
export const visitedUpTo = (n: number): Flag[] => Array.from({ length: n }, (_, index) => visited(index + 1));

export const makeSave = (flags: readonly Flag[] = []): SlotSave => requireSlotSave(makeSlotSave({ flags }));

/** The Choices report as the page builds it for this save and scope ("seen", the default, unless given). */
export const reportFor = (save: SlotSave, scope: SpoilerScope = "seen"): ChoiceReport => buildChoiceReport(save, gateFor(save, scope));

const entryFlags = (entry: Entry): Flag[] =>
  entry.kind === "choice"
    ? [
        ...entry.answers.flatMap((answer) => [...answer.flags, ...(answer.fallbackFlags ?? [])]),
        ...(entry.reachedWhen ?? []),
        ...(entry.requires ?? []),
      ]
    : [...entry.offeredWhen, ...entry.doneWhen, ...entry.missedWhen];

// Every flag the catalogue reads: the most a save could ever reveal.
export const ALL_CATALOGUE_FLAGS: readonly Flag[] = CHAPTERS.flatMap((chapter) => chapter.entries.flatMap(entryFlags));

// Chapter 3: all six odd jobs cleared (the precondition of Tifa's scene).
export const CH3_ALL_JOBS_CLEARED: readonly Flag[] = [7019, 7020, 7021, 7022, 7023, 7024];

/** The value, or a failed assertion naming what was missing. */
export function defined<T>(value: T | null | undefined, what: string): T {
  assert.ok(value !== undefined && value !== null, `${what} is missing`);
  return value;
}

export const allEntries = (report: ChoiceReport): EntryReport[] =>
  report.chapters.flatMap((chapter) => chapter.categories.flatMap((group) => group.entries));

export const findEntry = (report: ChoiceReport, id: string): EntryReport | undefined =>
  allEntries(report).find((entry) => entry.id === id);

export function asChoice(entry: EntryReport | null | undefined): ChoiceEntryReport {
  if (entry?.kind !== "choice") assert.fail(`expected a choice, got ${JSON.stringify(entry)}`);
  return entry;
}

export function asTask(entry: EntryReport | null | undefined): TaskEntryReport {
  if (entry?.kind !== "task") assert.fail(`expected a task, got ${JSON.stringify(entry)}`);
  return entry;
}

export const catalogueEntry = (id: string): Entry =>
  defined(CHAPTERS.flatMap((chapter) => chapter.entries).find((entry) => entry.id === id), id);

/** The story flags of a synthetic save, as the report reads them. */
export const flagsOf = (bytes: Uint8Array): FlagTest => storyFlags(requireSlotSave(bytes));
