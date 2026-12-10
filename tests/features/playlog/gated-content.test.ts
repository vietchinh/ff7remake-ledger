// What the Play Log keeps back under "seen" and "missed": area chips before
// the area is visited, rows before their system or venue, Hard-mode and
// post-game content before a clear, and the game's internal keys anywhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_NUMBERS, type ChapterNumber } from "../../../src/core/save-format.ts";
import type { SlotSave } from "../../../src/core/save.ts";
import { SPOILER_SCOPES, spoilerGate, type SpoilerGate, type SpoilerScope } from "../../../src/core/spoiler-gate.ts";
import { AREA_CHAPTERS, ENEMY_AREAS } from "../../../src/features/playlog/data/enemy-areas.ts";
import { buildPlayLogReport, shownAreas, type EnemyItem, type EnemyRow, type PlayLogReport } from "../../../src/features/playlog/report.ts";
import { attributeValues, elements, installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { gateFor } from "../../fixtures/gates.ts";
import { makeSave, type SaveContents } from "./save-fixtures.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/playlog/view.ts");

const reportFor = (save: SlotSave, scope: SpoilerScope): PlayLogReport => buildPlayLogReport(save, gateFor(save, scope));
const pageText = (contents: SaveContents, scope: SpoilerScope): string => renderedText(renderReport(reportFor(makeSave(contents), scope)));
const enemyRows = (report: PlayLogReport): EnemyRow[] => report.rows.filter((row): row is EnemyRow => row.id === "enemy-intel" || row.id === "enemies-assessed");
const enemy = (report: PlayLogReport, name: string): EnemyItem | undefined =>
  enemyRows(report).flatMap((row) => row.items).find((item) => item.name === name);

// The rendered list items of one enemy: its line in the missing list and its Battle Log row.
const enemyNodeTexts = (report: PlayLogReport, name: string): string[] =>
  elements(renderReport(report)).filter((node) => (node.tagName === "LI" || node.tagName === "TR") && node.textContent.includes(name)).map((node) => node.textContent);

test("every area an enemy is listed in has the chapter it is first visited in", () => {
  const areas = new Set(Object.values(ENEMY_AREAS).flat());
  assert.deepEqual([...areas].filter((area) => AREA_CHAPTERS[area] === undefined), []);
  assert.equal(AREA_CHAPTERS["Mako Reactor 5"], 7);
  assert.equal(AREA_CHAPTERS["Combat Simulator"], 16);
});

test("area chips show from the chapter each area is visited: Monodrive at Chapter 1, Sweeper at 5 and 7, Shock-Ray at 15", () => {
  assert.deepEqual(enemy(reportFor(makeSave({ chapter: 1, everythingDone: true }), "seen"), "Monodrive")?.areas, ["Mako Reactor 1"]);
  assert.ok(!enemy(reportFor(makeSave({ chapter: 5 }), "missed"), "Sweeper")?.areas?.includes("Mako Reactor 5"));
  assert.ok(enemy(reportFor(makeSave({ chapter: 7 }), "missed"), "Sweeper")?.areas?.includes("Mako Reactor 5"));
  assert.deepEqual(enemy(reportFor(makeSave({ chapter: 15 }), "missed"), "Shock-Ray")?.areas, ["Sector 7 Slums Pillar", "Fallen Plate"]);
  assert.deepEqual(enemy(reportFor(makeSave({ chapter: 15 }), "all"), "Shock-Ray")?.areas, ["Sector 7 Slums Pillar", "Fallen Plate", "Shinra Building"]);
});

test("an enemy whose areas are all hidden gets no Areas label and no placeholder (Shiva at Chapter 8)", () => {
  const report = reportFor(makeSave({ chapter: 8 }), "missed");
  const shiva = enemyNodeTexts(report, "Shiva");
  assert.ok(shiva.length > 0);
  for (const text of shiva) assert.doesNotMatch(text, /Areas:|Area not listed|Combat Simulator/);
});

const lastChapterGate = (scope: SpoilerScope): SpoilerGate => spoilerGate(18, scope, true);

test("an area with no known chapter is hidden under seen and missed, shown under all", () => {
  const gate = lastChapterGate;
  assert.deepEqual(shownAreas(gate("seen"), ["Mako Reactor 1", "Nowhere Known"]), ["Mako Reactor 1"]);
  assert.deepEqual(shownAreas(gate("missed"), ["Nowhere Known"]), []);
  assert.deepEqual(shownAreas(gate("all"), ["Mako Reactor 1", "Nowhere Known"]), ["Mako Reactor 1", "Nowhere Known"]);
});

test("no shown chip is past the cap, at caps 0-18 under seen and missed", () => {
  const caps: readonly (ChapterNumber | null)[] = [null, ...CHAPTER_NUMBERS];
  for (const cap of caps) {
    for (const scope of ["seen", "missed"] as const) {
      const save = makeSave({ chapter: cap ?? 18, cleared: true, everythingDone: true });
      const report = buildPlayLogReport(save, spoilerGate(cap, scope, true));
      const chips = enemyRows(report).flatMap((row) => row.items.flatMap((item) => item.areas ?? []));
      const late = chips.filter((area) => (AREA_CHAPTERS[area] ?? Infinity) > (cap ?? 0));
      assert.deepEqual(late, [], `${scope} cap ${String(cap)}`);
      const rendered = elements(renderReport(report)).filter((node) => node.className.includes("badge-soft")).map((node) => node.textContent);
      assert.ok(rendered.every((area) => (AREA_CHAPTERS[area] ?? Infinity) <= (cap ?? 0)), `${scope} cap ${String(cap)} rendered`);
    }
  }
});

test("Play Log rows wait for their system or venue: nothing of them at Chapter 1", () => {
  for (const scope of ["seen", "missed"] as const) {
    for (const everythingDone of [false, true]) {
      const text = pageText({ chapter: 1, everythingDone }, scope);
      for (const word of ["Battle Intel", "Odd Jobs", "Music Discs", "Colosseum", "Combat Simulation", "Enemy Skill", "Skill Learned", "Dresses", "Hard"]) {
        assert.ok(!new RegExp(String.raw`\b${word}\b`).test(text), `${scope} ${word}`);
      }
      assert.ok(!attributeValues(renderReport(reportFor(makeSave({ chapter: 1, everythingDone }), scope)), "title").includes("Skill Learned"), scope);
    }
  }
});

test("the generic rows show from Chapter 3 with the game's totals; the Shinra simulator from Chapter 16", () => {
  const at3 = pageText({ chapter: 3 }, "missed");
  assert.match(at3, /Battle Intel Reports Completed0 of \/20/);
  assert.match(at3, /Odd Jobs Completed0 of \/26/);
  assert.match(at3, /Music Discs Collected0 of \/31/);
  assert.doesNotMatch(pageText({ chapter: 15 }, "missed"), /Shinra Combat Simulation/);
  assert.match(pageText({ chapter: 16 }, "missed"), /Shinra Combat Simulation Battles Completed0 of \/15/);
});

const titles = (contents: SaveContents, scope: SpoilerScope): string[] => attributeValues(renderReport(reportFor(makeSave(contents), scope)), "title");

test("the Battle Log's Skill column shows with the Enemy Skills row only", () => {
  const headers = titles;
  assert.ok(!headers({ chapter: 12, everythingDone: true }, "seen").includes("Skill Learned"));
  assert.ok(headers({ chapter: 13, everythingDone: true }, "seen").includes("Skill Learned"));
  assert.ok(headers({ chapter: 1 }, "all").includes("Skill Learned"));
});

const POST_GAME = [/\bHard\b/, /Malboro/, /\?\?\?\?/, /Bad Breath/, /After beating the game/, /Chapter Select/, /Pride and Joy/];

test("a first playthrough at Chapter 17 shows nothing that needs a clear; a cleared save does", () => {
  for (const scope of ["seen", "missed"] as const) {
    const text = pageText({ chapter: 17, everythingDone: scope === "seen" }, scope);
    for (const pattern of POST_GAME) assert.doesNotMatch(text, pattern, `${scope} ${String(pattern)}`);
  }
  const cleared = pageText({ chapter: 17, cleared: true }, "missed");
  const named = POST_GAME.filter((pattern) => pattern.source !== "Chapter Select");
  for (const pattern of named) assert.match(cleared, pattern);
  assert.match(pageText({ chapter: 17, cleared: true, everythingDone: false }, "missed"), /Chapters Cleared on Hard Difficulty/);
  const everything = pageText({ chapter: 17 }, "all");
  for (const pattern of POST_GAME) assert.match(everything, pattern);
});

test("a cleared replay of Chapter 3 lists the Hard manuscripts of Chapters 1-3 only", () => {
  const manuscripts = reportFor(makeSave({ chapter: 3, cleared: true }), "missed").rows.find((row) => row.id === "manuscripts");
  const hard = (manuscripts?.items ?? []).filter((item) => item.requiresClear).map((item) => `${item.name}@${String(item.chapter)}`);
  assert.deepEqual(hard, ["The Art of Swordplay Vol. IV@2", "The Art of Swordplay Vol. V@3", "Sharpshooter's Companion Vol. IV@1", "Way of the Fist Vol. IV@3"]);
  assert.equal(reportFor(makeSave({ chapter: 3 }), "missed").rows.find((row) => row.id === "manuscripts")?.items.some((item) => item.requiresClear), false);
});

test("Weiss and The Immaculate One show only under all", () => {
  for (const cleared of [false, true]) {
    for (const scope of ["seen", "missed"] as const) {
      assert.doesNotMatch(pageText({ chapter: 17, cleared, everythingDone: scope === "seen" }, scope), /Weiss|Immaculate|INTERmission/, `${scope} ${String(cleared)}`);
    }
  }
  const all = pageText({ chapter: 17 }, "all");
  assert.match(all, /Weiss/);
  assert.match(all, /Immaculate/);
});

test("Shock-Ray is a Chapter 15 enemy", () => {
  for (const chapter of [12, 13, 14] as const) assert.doesNotMatch(pageText({ chapter }, "missed"), /Shock-Ray/);
  assert.match(pageText({ chapter: 15 }, "missed"), /Shock-Ray/);
});

test("no tooltip is an internal enemy key, in any scope", () => {
  for (const scope of SPOILER_SCOPES) {
    const titles = attributeValues(renderReport(reportFor(makeSave({ chapter: 18, cleared: true, everythingDone: true }), scope)), "title");
    assert.ok(titles.every((title) => !/^(E[NB]|SU)\d{4}_/.test(title)), scope);
  }
});
