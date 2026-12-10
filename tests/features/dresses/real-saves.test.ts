// Optional check against real saves: set FF7R_SAVE_DIR to a folder of
// ff7remake*.sav files. The files are only read, never written or copied.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { CHAPTER_COUNT } from "../../../src/core/save-format.ts";
import { currentChapter, requireSlotSave, SaveFormatError } from "../../../src/core/save.ts";
import { buildDressReport } from "../../../src/features/dresses/report.ts";
import { EVERYTHING } from "../../fixtures/gates.ts";

const saveDirectory = process.env["FF7R_SAVE_DIR"] ?? "";
const skip = saveDirectory === "" ? "FF7R_SAVE_DIR is not set" : false;
const SLOT_SAVE = /^ff7remake\d{3}\.sav$/;
const OTHER_SAVE = /^ff7remake(?:common|device)\.sav$/;

async function saveNames(pattern: RegExp): Promise<string[]> {
  const names = await readdir(saveDirectory);
  return names.filter((name) => pattern.test(name)).toSorted((a, b) => a.localeCompare(b));
}

const readSave = (name: string): Promise<Uint8Array> => readFile(path.join(saveDirectory, name));

test("every real slot save gives a plausible report", { skip }, async () => {
  const names = await saveNames(SLOT_SAVE);
  assert.ok(names.length > 0, "no ff7remakeNNN.sav files in FF7R_SAVE_DIR");
  for (const name of names) {
    const bytes = await readSave(name);
    const save = requireSlotSave(bytes);
    const report = buildDressReport(save, EVERYTHING);
    const chapter = currentChapter(save) ?? 0;
    assert.ok(report.ownedTotal >= 0 && report.ownedTotal <= 9, `${name}: ownedTotal ${String(report.ownedTotal)}`);
    assert.ok(chapter >= 1 && chapter <= CHAPTER_COUNT, `${name}: chapter ${String(chapter)}`);
  }
});

test("the common and device saves are rejected", { skip }, async () => {
  const names = await saveNames(OTHER_SAVE);
  for (const name of names) {
    const bytes = await readSave(name);
    assert.throws(() => buildDressReport(requireSlotSave(bytes), EVERYTHING), SaveFormatError, name);
  }
});
