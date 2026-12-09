// Optional check against real saves: set FF7R_SAVE_DIR to a folder of
// ff7remake*.sav files. The files are only read, never written or copied.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { buildDressReport, SaveFormatError } from "../src/dress-report.ts";
import { SAVE_LAYOUT } from "../src/save-format.ts";

const saveDir = process.env["FF7R_SAVE_DIR"];
const skip = saveDir === undefined ? "FF7R_SAVE_DIR is not set" : false;
const SLOT_SAVE = /^ff7remake\d{3}\.sav$/;
const OTHER_SAVE = /^ff7remake(?:common|device)\.sav$/;

async function namesIn(dir: string, pattern: RegExp): Promise<string[]> {
  return (await readdir(dir)).filter((name) => pattern.test(name)).toSorted();
}

test("every real slot save gives a plausible report", { skip }, async () => {
  const dir = saveDir ?? "";
  const names = await namesIn(dir, SLOT_SAVE);
  assert.ok(names.length > 0, "no ff7remakeNNN.sav files in FF7R_SAVE_DIR");
  for (const name of names) {
    const report = buildDressReport(await readFile(join(dir, name)));
    assert.ok(report.ownedTotal >= 0 && report.ownedTotal <= 9, `${name}: ownedTotal ${String(report.ownedTotal)}`);
    assert.ok(report.chapter >= 1 && report.chapter <= SAVE_LAYOUT.chapterCount, `${name}: chapter ${String(report.chapter)}`);
  }
});

test("the common and device saves are rejected", { skip }, async () => {
  const dir = saveDir ?? "";
  for (const name of await namesIn(dir, OTHER_SAVE)) {
    const bytes = await readFile(join(dir, name));
    assert.throws(() => buildDressReport(bytes), SaveFormatError, name);
  }
});
