// The shared spoiler gate, once for every tab: three scopes over a chapter cap
// (the current chapter, also after the ending) and the feature's "seen".
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROGRESS_FLAGS, type ChapterNumber } from "../../src/core/save-format.ts";
import { currentChapter, requireSlotSave } from "../../src/core/save.ts";
import { chapterShown, shownItems, spoilerGate, visibility, type ItemChapter, type SpoilerScope } from "../../src/core/spoiler-gate.ts";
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
const row = (scope: SpoilerScope, cap: ChapterNumber | null, seen: boolean): string[] =>
  ITEMS.map((chapter) => visibility(spoilerGate(cap, scope), { chapter, seen }));

test("visibility: 3 scopes × each kind of save × seen or not", () => {
  const expected: Readonly<Record<string, Readonly<Record<SpoilerScope, readonly [string[], string[]]>>>> = {
    capped: {
      seen: [["seen", "seen", "hidden", "hidden", "hidden", "hidden"], ["hidden", "hidden", "hidden", "hidden", "hidden", "hidden"]],
      missed: [["seen", "seen", "hidden", "hidden", "hidden", "hidden"], ["missed", "missed", "hidden", "hidden", "hidden", "hidden"]],
      all: [["seen", "seen", "seen", "seen", "seen", "seen"], ["missed", "missed", "missed", "missed", "missed", "missed"]],
    },
    none: {
      seen: [Array.from({ length: 6 }, () => "hidden"), Array.from({ length: 6 }, () => "hidden")],
      missed: [Array.from({ length: 6 }, () => "hidden"), Array.from({ length: 6 }, () => "hidden")],
      all: [Array.from({ length: 6 }, () => "seen"), Array.from({ length: 6 }, () => "missed")],
    },
  };
  for (const [name, cap] of Object.entries(SAVES)) {
    const table = expected[cap === null ? "none" : "capped"];
    for (const scope of ["seen", "missed", "all"] as const) {
      assert.deepEqual([row(scope, cap, true), row(scope, cap, false)], table?.[scope], `${name}, ${scope}`);
    }
  }
});

test("chapterShown: rows and groups that name their chapter", () => {
  assert.deepEqual([3, 4, "unknown"].map((chapter) => chapterShown(spoilerGate(3, "seen"), chapter as ItemChapter)), [true, false, false]);
  assert.equal(chapterShown(spoilerGate(3, "missed"), 4), false);
  assert.equal(chapterShown(spoilerGate(null, "all"), "intermission"), true);
});

const gated = ({ c, s }: { readonly c: ChapterNumber; readonly s: boolean }): { chapter: ChapterNumber; seen: boolean } => ({ chapter: c, seen: s });

test("shownItems keeps order and drops what the gate hides", () => {
  const items = [{ c: 1 as const, s: false }, { c: 2 as const, s: true }, { c: 5 as const, s: true }];
  assert.deepEqual(shownItems(spoilerGate(3, "seen"), items, gated), [items[1]]);
  assert.deepEqual(shownItems(spoilerGate(3, "missed"), items, gated), [items[0], items[1]]);
  assert.deepEqual(shownItems(spoilerGate(3, "all"), items, gated), items);
});
