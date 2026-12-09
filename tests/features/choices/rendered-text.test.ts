// Renders the report through features/choices/view.ts (with a tiny document shim) and
// checks the words a player would actually read for spoilers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { requireSlotSave } from "../../../src/core/save.ts";
import { buildChoiceReport } from "../../../src/features/choices/report.ts";
import { installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { CH3_ALL_JOBS_CLEARED, defined, makeSave, started, visitedUpTo } from "./save-fixtures.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/choices/view.ts");

const pageText = (bytes: Uint8Array): string => renderedText(renderReport(buildChoiceReport(requireSlotSave(bytes))));

// Words that would hint at unseen content, anywhere on the page.
const NEVER = [/\bsix\b/i, /\d+\s*(–|-|to)?\s*\d*\s*odd jobs/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i, /\ball \d+\b/i];
// Allowed only once Chapter 9 has been finished.
const BEFORE_CH9_CLEARED = [/wall market/i, /\bSam\b/, /Madam M/];

const assertNone = (text: string, patterns: readonly RegExp[]): void => {
  for (const pattern of patterns) assert.doesNotMatch(text, pattern);
};
const markedLines = (text: string): string[] => text.split("\n").filter((line) => line.includes("(your answer)"));

test("early save (in Chapter 3, Tifa's scene not played): only Chapter 3 jobs, no hints", () => {
  // Four jobs offered, two done; the game's default Tifa answer is set although she never asked.
  const text = pageText(makeSave([...visitedUpTo(3), started(3), 7002, 7003, 7004, 7005, 7021, 7022, 7062]));
  assert.match(text, /Chapter 3/);
  assert.match(text, /On the Prowl/);
  assert.doesNotMatch(text, /Tifa/);
  assert.doesNotMatch(text, /Aerith/);
  assert.doesNotMatch(text, /\(your answer\)/);
  assertNone(text, [...NEVER, ...BEFORE_CH9_CLEARED]);
});

test("Chapter 3 finished with Tifa's scene: her question shows, one answer marked, no dress talk", () => {
  const text = pageText(makeSave([...visitedUpTo(4), started(4), 7002, 7003, 7004, 7005, ...CH3_ALL_JOBS_CLEARED, 7063]));
  assert.match(text, /Something refined \/ Something… sporty\? \(your answer\) \/ Something exotic\?/);
  assert.equal(markedLines(text).length, 1);
  assertNone(text, [...NEVER, ...BEFORE_CH9_CLEARED]);
});

test("start of Chapter 9 (Chapter 8 finished, four jobs seen): Aerith shows, nothing about the rest", () => {
  const ch8Jobs = [7200, 7203, 7205, 7208, 7210, 7214, 7215, 7219];
  const text = pageText(makeSave([...visitedUpTo(9), started(9), ...CH3_ALL_JOBS_CLEARED, 7064, ...ch8Jobs, 5824]));
  assert.match(text, /How much Aerith saw Cloud help out/);
  assert.match(text, /Rank C \(your answer\) \/ Rank B \/ Rank A/);
  assert.doesNotMatch(text, /Angel of the Slums|Paying Respects/);
  assert.doesNotMatch(text, /^Chapter (9|14)/m);
  assert.equal(markedLines(text).length, 2);
  assertNone(text, [...NEVER, ...BEFORE_CH9_CLEARED]);
});

// A real save folder, if given (FF7R_SAVE_DIR=... npm test); skipped otherwise, e.g. in CI.
const SAVE_DIR = process.env["FF7R_SAVE_DIR"] ?? "";
const newestSave = (): string | undefined => readdirSync(SAVE_DIR)
  .filter((name) => /^ff7remake0\d\d\.sav$/.test(name))
  .map((name) => path.join(SAVE_DIR, name))
  .toSorted((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];

test("newest real save: no hints, no dress talk, every single-answer choice marked once", { skip: !(SAVE_DIR && existsSync(SAVE_DIR)) && "set FF7R_SAVE_DIR to check a real save" }, () => {
  const text = pageText(new Uint8Array(readFileSync(defined(newestSave(), "a slot save in FF7R_SAVE_DIR"))));
  assertNone(text, NEVER);
  const singleAnswerLines = text.split("\n").filter((line) => line.includes(" / ") && !line.includes("(yes)"));
  for (const line of singleAnswerLines) assert.equal(line.split("(your answer)").length - 1, 1, line);
});
