// What the Choices tab words carefully: entries of the chapter being played
// under "missed", outcomes decided off screen under "seen", and the empty state.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_NUMBERS, PROGRESS_FLAGS } from "../../../src/core/save-format.ts";
import { SPOILER_SCOPES } from "../../../src/core/spoiler-gate.ts";
import { consequenceShown } from "../../../src/features/choices/report.ts";
import { spoilerGate } from "../../../src/core/spoiler-gate.ts";
import { installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { asChoice, CH3_ALL_JOBS_CLEARED, findEntry, makeSave, reportFor, started, visitedUpTo } from "./save-fixtures.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/choices/view.ts");

const LAYOUTS = ["mosaic", "timeline"] as const;
const pageTexts = (flags: readonly number[], scope: "seen" | "missed" | "all"): string[] =>
  LAYOUTS.map((layout) => renderedText(renderReport(reportFor(makeSave(flags), scope), { layout })));
const inChapter = (n: number, ...flags: number[]): number[] => [...visitedUpTo(n), started(n), ...flags];

test("the Chapter 7 entry names no boss, at every scope", () => {
  const texts = SPOILER_SCOPES.flatMap((scope) => [inChapter(7), inChapter(8, 5650)].flatMap((flags) => pageTexts(flags, scope)));
  assert.ok(texts.every((text) => !text.includes("Airbuster")));
  assert.match(pageTexts(inChapter(8, 5650), "seen").join("\n"), /Which parts Cloud's keycards removed most/);
  assert.match(pageTexts(inChapter(8, 5650), "seen")[0] ?? "", /Keycard consoles: AI programming cores/);
});

test("missed in Chapter 9 before the route is set: neutral wording, no Madam M, no massage parlour", () => {
  const texts = pageTexts(inChapter(9), "missed");
  for (const text of texts) {
    assert.match(text, /Whose favours Cloud ran around Wall Market for\s*Not reached/);
    assert.match(text, /Sam's[\s/]*Someone else's/);
    assert.match(text, /Decided by your answers and favours during this chapter\./);
    assert.doesNotMatch(text, /Madam M|massage/i);
  }
  // Once the route is set, or the chapter is behind, the entry has its own wording.
  for (const flags of [inChapter(9, 6877), inChapter(9, 6878), inChapter(10)]) {
    assert.match(pageTexts(flags, "missed").join("\n"), /Madam M's/);
    assert.match(pageTexts(flags, "missed").join("\n"), /the massage parlour/);
  }
});

test("seen lists only the route the save took; an on-screen menu (Tifa's question) keeps all three answers", () => {
  const route = asChoice(findEntry(reportFor(makeSave(inChapter(10, 6878))), "ch9-route"));
  assert.deepEqual(route.answers.map((answer) => answer.label), ["Sam's"]);
  const tifaTexts = pageTexts(inChapter(3, ...CH3_ALL_JOBS_CLEARED, 7063), "seen");
  for (const text of tifaTexts) {
    assert.match(text, /Tifa: “I wonder what would suit me\.” \(“Alone at Last”\)/);
    assert.doesNotMatch(text, /dress|Wall Market|Chapter 9/i);
  }
  const tifa = asChoice(findEntry(reportFor(makeSave(inChapter(3, ...CH3_ALL_JOBS_CLEARED, 7063))), "ch3-tifa-outfit"));
  assert.deepEqual(tifa.answers.map((answer) => answer.label), ["Something refined", "Something… sporty?", "Something exotic?"]);
  assert.equal(tifa.shortTitle, "Tifa's question");
});

const played = (f: number): boolean => f === 6244;
const none = (): boolean => false;

test("consequence text: seen once played or once its chapter is behind; missed from its chapter, once played where flags mark it; all always", () => {
  const consequence = { chapter: 14, flags: [6244] } as const;
  assert.equal(consequenceShown(spoilerGate(14, "seen", false), consequence, none), false);
  assert.equal(consequenceShown(spoilerGate(14, "seen", false), consequence, played), true);
  assert.equal(consequenceShown(spoilerGate(15, "seen", false), consequence, none), true);
  assert.equal(consequenceShown(spoilerGate(14, "missed", false), consequence, none), false);
  assert.equal(consequenceShown(spoilerGate(13, "missed", false), consequence, played), false);
  assert.equal(consequenceShown(spoilerGate(14, "missed", false), consequence, played), true);
  assert.equal(consequenceShown(spoilerGate(9, "missed", false), { chapter: 9 }, none), true);
  assert.equal(consequenceShown(spoilerGate(9, "seen", false), { chapter: 9 }, none), false);
  assert.equal(consequenceShown(spoilerGate(1, "all", false), consequence, none), true);
});

test("a save with nothing recorded yet: one neutral line, no 'yet', no advice", () => {
  const text = renderedText(renderReport(reportFor(makeSave(inChapter(1)))));
  assert.ok(text.split("\n").includes("No choices recorded in this save."));
  assert.doesNotMatch(text, /\byet\b|Play on/);
});

test("the pull-up levels are Chapter 14 entries: none under missed at Chapter 13, all three from Chapter 14", () => {
  assert.doesNotMatch(pageTexts(inChapter(13), "missed").join("\n"), /Pull-up/);
  const texts = pageTexts(inChapter(14), "missed");
  for (const level of ["Easy", "Normal", "Hard"]) assert.ok(texts.every((text) => text.includes(`Pull-up contest won on ${level}`)), level);
});

test("no chapter after the cap, under seen and missed, cleared or not, in either layout", () => {
  for (const chapter of CHAPTER_NUMBERS) {
    const later = new RegExp(String.raw`Chapter (${CHAPTER_NUMBERS.filter((n) => n > chapter).join("|") || "none"})(?!\d)`);
    for (const cleared of [false, true]) {
      const flags = [...inChapter(chapter), ...(cleared ? [PROGRESS_FLAGS.gameCleared] : [])];
      const texts = [...pageTexts(flags, "seen"), ...pageTexts(flags, "missed")];
      assert.ok(texts.every((text) => !later.test(text)), `${String(chapter)} ${String(cleared)}`);
    }
  }
});
