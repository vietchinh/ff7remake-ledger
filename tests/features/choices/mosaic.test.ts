// The mosaic layout: one tile per chapter the report gives (and no other), its
// panel opening in the row under it, and the arrow keys moving between tiles.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROGRESS_FLAGS } from "../../../src/core/save-format.ts";
import { lastInRow, neighbourIndex, nextOpen, tileOrderClasses } from "../../../src/features/choices/mosaic.ts";
import type { ChoiceReport } from "../../../src/features/choices/report.ts";
import { dispatch, elements, focusedElement, installDocumentShim, renderedText, type ShimElement } from "../../fixtures/dom-shim.ts";
import { CH3_ALL_JOBS_CLEARED, makeSave, reportFor, started, visitedUpTo } from "./save-fixtures.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/choices/view.ts");

// Early Chapter 4 with Tifa's answer; Chapter 9 with Aerith's rank; cleared and
// replaying Chapter 3; cleared and playing Chapter 14 (Tifa now).
const EARLY = makeSave([...visitedUpTo(4), started(4), 7002, 7003, 7004, 7005, ...CH3_ALL_JOBS_CLEARED, 7063]);
const MID = makeSave([...visitedUpTo(9), started(9), ...CH3_ALL_JOBS_CLEARED, 7064, 7200, 7203, 7205, 7208, 7210, 7214, 7215, 7219, 5824]);
const REPLAY_CH3 = makeSave([PROGRESS_FLAGS.gameCleared, started(3), ...CH3_ALL_JOBS_CLEARED, 7063, 5826, 6244, 7557]);
const CLEARED = makeSave([PROGRESS_FLAGS.gameCleared, started(14), ...CH3_ALL_JOBS_CLEARED, 7063, 5826, 6878, 6244, 6246, 7557]);
const SAVES = { EARLY, MID, REPLAY_CH3, CLEARED };
const SCOPES = ["seen", "missed", "all"] as const;
const NEVER = [/\bsix\b/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i];

interface Mosaic {
  readonly nodes: (Node | string)[];
  readonly grid: ShimElement;
  readonly tiles: ShimElement[];
  readonly panels: ShimElement[];
}

function mosaic(report: ChoiceReport): Mosaic {
  const nodes = renderReport(report, { layout: "mosaic" });
  const all = elements(nodes);
  const grid = all.find((element) => element.classNames.includes("mosaic"));
  assert.ok(grid);
  const tiles = all.filter((element) => element.tagName === "BUTTON" && element.attributes["aria-controls"] !== undefined);
  const panels = tiles.map((tile) => {
    const panel = all.find((element) => element.attributes["id"] === tile.attributes["aria-controls"]);
    assert.ok(panel, tile.attributes["aria-controls"]);
    return panel;
  });
  return { nodes, grid, tiles, panels };
}

const chapterOf = (tile: ShimElement): number => Number(tile.attributes["aria-controls"]?.replace("choices-chapter-", ""));
const isOpen = (tile: ShimElement): boolean => tile.attributes["aria-expanded"] === "true";
const isHidden = (panel: ShimElement): boolean => "hidden" in panel.attributes;
const textOf = (node: ShimElement): string => renderedText([node as unknown as Node]);

test("grid arithmetic: the last tile of a row, at 3, 4 and 6 across", () => {
  assert.deepEqual([0, 2, 3, 5].map((index) => lastInRow(index, 3)), [2, 2, 5, 5]);
  assert.deepEqual([0, 3, 4].map((index) => lastInRow(index, 4)), [3, 3, 7]);
  assert.deepEqual([0, 5, 6].map((index) => lastInRow(index, 6)), [5, 5, 11]);
});

test("order classes: tiles after the open tile's row move below its panel, per width tier", () => {
  // Nothing open: every tile keeps its place at every width.
  assert.deepEqual(tileOrderClasses(4, null), ["order-none", "md:order-none", "lg:order-none"]);
  // Tile 1 open: phones (3 across) move tiles 3+, tablets (4) tiles 4+, desktops (6) tiles 6+.
  assert.deepEqual([2, 3, 4, 5, 6].map((tile) => tileOrderClasses(tile, 1)), [
    ["order-none", "md:order-none", "lg:order-none"],
    ["order-2", "md:order-none", "lg:order-none"],
    ["order-2", "md:order-2", "lg:order-none"],
    ["order-2", "md:order-2", "lg:order-none"],
    ["order-2", "md:order-2", "lg:order-2"],
  ]);
  assert.deepEqual(tileOrderClasses(1, 1), ["order-none", "md:order-none", "lg:order-none"]);
});

test("tapping: a tile opens, tapping it again closes, another tile switches", () => {
  assert.equal(nextOpen(null, 2), 2);
  assert.equal(nextOpen(2, 2), null);
  assert.equal(nextOpen(2, 5), 5);
});

test("keyboard: arrows move like a calendar, stop at the edges; Home and End; other keys don't move", () => {
  const shape = { count: 7, columns: 3 };
  assert.equal(neighbourIndex(0, "ArrowRight", shape), 1);
  assert.equal(neighbourIndex(2, "ArrowRight", shape), 3);
  assert.equal(neighbourIndex(6, "ArrowRight", shape), 6);
  assert.equal(neighbourIndex(0, "ArrowLeft", shape), 0);
  assert.equal(neighbourIndex(1, "ArrowDown", shape), 4);
  // The last row holds only tile 6: down from 4 or 5 goes there; down from it stays.
  assert.equal(neighbourIndex(5, "ArrowDown", shape), 6);
  assert.equal(neighbourIndex(6, "ArrowDown", shape), 6);
  assert.equal(neighbourIndex(4, "ArrowUp", shape), 1);
  assert.equal(neighbourIndex(1, "ArrowUp", shape), 1);
  assert.equal(neighbourIndex(4, "Home", shape), 0);
  assert.equal(neighbourIndex(1, "End", shape), 6);
  assert.equal(neighbourIndex(1, "Enter", shape), null);
  assert.equal(neighbourIndex(0, "ArrowDown", { count: 7, columns: 6 }), 6);
});

test("tiles: one per chapter of the report, in its order, at every scope, early, mid and cleared", () => {
  for (const [name, save] of Object.entries(SAVES)) {
    for (const scope of SCOPES) {
      const report = reportFor(save, scope);
      const { tiles, panels } = mosaic(report);
      assert.deepEqual(tiles.map(chapterOf), report.chapters.map((chapter) => chapter.number), `${name} ${scope}`);
      assert.equal(panels.length, tiles.length);
    }
  }
  // Spot checks of the gate the tiles follow: nothing after the current chapter but under "all".
  assert.deepEqual(mosaic(reportFor(EARLY)).tiles.map(chapterOf), [3]);
  assert.ok(mosaic(reportFor(MID, "missed")).tiles.map(chapterOf).every((n) => n <= 9));
  assert.deepEqual(mosaic(reportFor(REPLAY_CH3)).tiles.map(chapterOf), [3]);
  // Cleared, but replaying Chapter 3: no Chapter 14 tile under "missed" either.
  assert.deepEqual(mosaic(reportFor(REPLAY_CH3, "missed")).tiles.map(chapterOf), [1, 3]);
  assert.ok(mosaic(reportFor(EARLY, "all")).tiles.map(chapterOf).includes(14));
});

test("tiles hint at nothing: no hint words, and the key names only the kinds shown", () => {
  for (const save of Object.values(SAVES)) {
    for (const scope of SCOPES) {
      const text = renderedText(mosaic(reportFor(save, scope)).nodes);
      for (const pattern of NEVER) assert.doesNotMatch(text, pattern);
    }
  }
  const seen = renderedText(mosaic(reportFor(EARLY)).nodes);
  assert.match(seen, /Choice made/);
  assert.doesNotMatch(seen, /Scene not played|Missed|Not reached|Not finished/);
  assert.match(renderedText(mosaic(reportFor(EARLY, "all")).nodes), /Scene not played/);
});

test("a tile shows its chapter, the answers chosen and a cell per entry", () => {
  const { tiles } = mosaic(reportFor(MID));
  const ch3 = tiles.find((tile) => chapterOf(tile) === 3);
  assert.ok(ch3);
  const text = textOf(ch3);
  assert.match(text, /Chapter 3: Home Sweet Slum/);
  assert.match(text, /Tifa's question: Something exotic\?/);
  assert.match(text, /Rat Problem: Done\./);
  assert.match(text, /Tifa's question: chosen\./);
});

test("opening: the panel shows, the tiles after its row move below it, tapping again closes", () => {
  const { tiles, panels } = mosaic(reportFor(CLEARED, "all"));
  assert.ok(tiles.length > 6);
  assert.ok(panels.every(isHidden));
  assert.equal(tiles.filter((tile) => tile.attributes["tabindex"] === "0").length, 1);
  const [first] = tiles;
  assert.ok(first);
  dispatch(first, "click");
  assert.deepEqual(panels.map(isHidden), panels.map((_, index) => index !== 0));
  assert.deepEqual(tiles.map(isOpen), tiles.map((_, index) => index === 0));
  assert.ok(panels[0]?.classNames.includes("order-1"));
  assert.deepEqual(tiles.map((tile) => tile.classNames.includes("lg:order-2")), tiles.map((_, index) => index > 5));
  assert.deepEqual(tiles.map((tile) => tile.classNames.includes("order-2")), tiles.map((_, index) => index > 2));
  dispatch(first, "click");
  assert.ok(panels.every(isHidden));
  assert.ok(tiles.every((tile) => !isOpen(tile) && !tile.classNames.includes("order-2")));
});

test("closing: the close button and Escape close the panel and return to its tile", () => {
  const { grid, tiles, panels } = mosaic(reportFor(CLEARED, "all"));
  const [, second] = tiles;
  assert.ok(second && panels[1]);
  dispatch(second, "click");
  const close = elements([panels[1] as unknown as Node]).find((element) => element.tagName === "BUTTON");
  assert.ok(close);
  dispatch(close, "click");
  assert.ok(panels.every(isHidden));
  assert.equal(focusedElement(), second);
  dispatch(second, "click");
  dispatch(grid, "keydown", "Escape");
  assert.ok(panels.every(isHidden));
  assert.equal(focusedElement(), second);
});

test("arrow keys move the focus and the one tab stop, by the grid's columns as laid out", () => {
  Object.assign(globalThis, { getComputedStyle: () => ({ gridTemplateColumns: "1fr 1fr 1fr" }) });
  const { tiles } = mosaic(reportFor(CLEARED, "all"));
  const [first] = tiles;
  assert.ok(first);
  dispatch(first, "keydown", "ArrowDown");
  assert.equal(focusedElement(), tiles[3]);
  assert.deepEqual(tiles.map((tile) => tile.attributes["tabindex"]), tiles.map((_, index) => (index === 3 ? "0" : "-1")));
  dispatch(first, "keydown", "End");
  assert.equal(focusedElement(), tiles.at(-1));
});

test("the Chapter 14 panel has the night visit, the counts, the planner and the rules (missed, once the scene is played)", () => {
  const { tiles, panels } = mosaic(reportFor(CLEARED, "missed"));
  const index = tiles.findIndex((tile) => chapterOf(tile) === 14);
  const panel = panels[index];
  const tile = tiles[index];
  assert.ok(panel && tile);
  const text = textOf(panel);
  assert.match(text, /Who joined Cloud on the sleepless night/);
  assert.match(text, /If you play Chapter 14 now: Tifa \(Tifa's odd jobs cleared in Chapter 3: 6/);
  assert.match(text, /Plan a different visitor/);
  assert.match(text, /How the game decides/);
  assert.match(text, /Anything else → Tifa \(applies to your save\)/);
  assert.match(textOf(tile), /If played now: Tifa/);
  assert.match(textOf(tile), /Sleepless night: Tifa \+ Aerith/);
});
