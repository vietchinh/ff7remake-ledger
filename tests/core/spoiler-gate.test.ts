// The shared spoiler gate, once for every tab: three scopes over a chapter cap
// (the current chapter, also after the ending) and the feature's "seen".
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROGRESS_FLAGS, type ChapterNumber } from "../../src/core/save-format.ts";
import { currentChapter, requireSlotSave } from "../../src/core/save.ts";
import { chapterShown, clearShown, isShown, shownItems, shownText, spoilerGate, type ItemChapter, type SpoilerScope } from "../../src/core/spoiler-gate.ts";
import { makeSlotSave } from "../fixtures/slot-save.ts";

const STARTED_3 = PROGRESS_FLAGS.chapterStartedFirst + 2;
const current = (flags: readonly number[], areaByte = 0): ChapterNumber | null => currentChapter(requireSlotSave(makeSlotSave({ flags, areaByte })));

// The current chapter of each kind of save, as the app reads it.
const SAVES: Readonly<Record<string, ChapterNumber | null>> = {
  "no save": null,
  "first playthrough, Chapter 3": current([STARTED_3], 2),
  "cleared, replaying Chapter 3": current([PROGRESS_FLAGS.gameCleared, STARTED_3], 8),
  "no current chapter (area byte past the main game)": current([], 20),
};

test("the cap is the current chapter: a Chapter Select replay after the ending is its chapter", () => {
  assert.deepEqual(Object.values(SAVES), [null, 3, 3, null]);
});

const ITEMS: readonly ItemChapter[] = [2, 3, 4, 18, "intermission", "unknown"];
// One character per item of ITEMS: "+" shown, "-" hidden.
const row = (scope: SpoilerScope, cap: ChapterNumber | null, seen: boolean): string =>
  ITEMS.map((chapter) => (isShown(spoilerGate(cap, scope, false), { chapter, seen }) ? "+" : "-")).join("");

test("isShown: 3 scopes × each kind of save × seen or not", () => {
  // [seen items, unseen items] per scope, for a save with a current chapter (3) and one without.
  const expected: Readonly<Record<string, Readonly<Record<SpoilerScope, readonly [string, string]>>>> = {
    capped: { seen: ["++----", "------"], missed: ["++----", "++----"], all: ["++++++", "++++++"] },
    none: { seen: ["------", "------"], missed: ["------", "------"], all: ["++++++", "++++++"] },
  };
  for (const [name, cap] of Object.entries(SAVES)) {
    const table = expected[cap === null ? "none" : "capped"];
    for (const scope of ["seen", "missed", "all"] as const) {
      assert.deepEqual([row(scope, cap, true), row(scope, cap, false)], table?.[scope], `${name}, ${scope}`);
    }
  }
});

test("chapterShown: rows and groups that name their chapter", () => {
  assert.deepEqual([3, 4, "unknown"].map((chapter) => chapterShown(spoilerGate(3, "seen", false), chapter as ItemChapter)), [true, false, false]);
  assert.equal(chapterShown(spoilerGate(3, "missed", false), 4), false);
  assert.equal(chapterShown(spoilerGate(null, "all", false), "intermission"), true);
});

const gated = ({ c, s }: { readonly c: ChapterNumber; readonly s: boolean }): { chapter: ChapterNumber; seen: boolean } => ({ chapter: c, seen: s });

test("shownItems keeps order and drops what the gate hides", () => {
  const items = [{ c: 1 as const, s: false }, { c: 2 as const, s: true }, { c: 5 as const, s: true }];
  assert.deepEqual(shownItems(spoilerGate(3, "seen", false), items, gated), [items[1]]);
  assert.deepEqual(shownItems(spoilerGate(3, "missed", false), items, gated), [items[0], items[1]]);
  assert.deepEqual(shownItems(spoilerGate(3, "all", false), items, gated), items);
});

test("shownText keeps the parts of shown chapters, in order; a plain string is shown whole", () => {
  const text = [{ chapter: 3, text: "Ch3 spot" }, { chapter: 15, text: ", or Ch15" }, { chapter: 3, text: "." }] as const;
  assert.equal(shownText(spoilerGate(3, "missed", false), text), "Ch3 spot.");
  assert.equal(shownText(spoilerGate(14, "seen", false), text), "Ch3 spot.");
  assert.equal(shownText(spoilerGate(3, "all", false), text), "Ch3 spot, or Ch15.");
  assert.equal(shownText(spoilerGate(null, "seen", false), "plain"), "plain");
});

const hardOnly = (chapter: ChapterNumber, seen: boolean): { chapter: ChapterNumber; seen: boolean; requiresClear: boolean } => ({ chapter, seen, requiresClear: true });

test("requires a clear: under seen and missed only on a cleared save, and still within the cap; all shows it regardless", () => {
  const shown = (cap: ChapterNumber | null, scope: SpoilerScope, cleared: boolean): string =>
    [hardOnly(2, true), hardOnly(2, false), hardOnly(4, false)].map((item) => (isShown(spoilerGate(cap, scope, cleared), item) ? "+" : "-")).join("");
  assert.deepEqual([shown(3, "seen", false), shown(3, "missed", false), shown(3, "all", false)], ["---", "---", "+++"]);
  assert.deepEqual([shown(3, "seen", true), shown(3, "missed", true), shown(3, "all", true)], ["+--", "++-", "+++"]);
  assert.deepEqual([shown(null, "missed", true), shown(null, "all", false)], ["---", "+++"]);
  assert.equal(clearShown(spoilerGate(17, "missed", false), true), false);
  assert.equal(clearShown(spoilerGate(17, "missed", false)), true);
});

test("a text part that needs a clear shows only with it (and its chapter)", () => {
  const text = [{ chapter: 15, text: "Ch15 spot." }, { chapter: 15, text: " On a cleared save, also Ch3.", requiresClear: true }] as const;
  assert.equal(shownText(spoilerGate(15, "missed", false), text), "Ch15 spot.");
  assert.equal(shownText(spoilerGate(15, "missed", true), text), "Ch15 spot. On a cleared save, also Ch3.");
  assert.equal(shownText(spoilerGate(14, "missed", true), text), "");
  assert.equal(shownText(spoilerGate(1, "all", false), text), "Ch15 spot. On a cleared save, also Ch3.");
});

test("a save with no chapter counts as cap 0 under seen and missed, cleared or not", () => {
  for (const scope of ["seen", "missed"] as const) {
    for (const cleared of [false, true]) {
      const gate = spoilerGate(null, scope, cleared);
      assert.ok([1, 14, 18, "intermission", "unknown"].every((chapter) => !chapterShown(gate, chapter as ItemChapter)), `${scope} ${String(cleared)}`);
    }
  }
});
