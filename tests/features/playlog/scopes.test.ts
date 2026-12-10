// The Play Log under each spoiler scope: every shown row keeps the game's
// done/total; "seen" lists only done items of chapters up to the current one,
// "missed" adds the undone ones of those chapters, "all" lists everything.
// Rows naming a later system, venue or scene hide with its chapter.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_NUMBERS, type ChapterNumber } from "../../../src/core/save-format.ts";
import type { SlotSave } from "../../../src/core/save.ts";
import { SPOILER_SCOPES, type SpoilerScope } from "../../../src/core/spoiler-gate.ts";
import { buildPlayLogReport, type PlayLogReport, type PlayLogRow } from "../../../src/features/playlog/report.ts";
import { attributeValues, installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { EVERYTHING, gateFor } from "../../fixtures/gates.ts";
import { makeSave, type SaveContents } from "./save-fixtures.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/playlog/view.ts");

const SAVES = {
  "early (Chapter 2)": { chapter: 2 },
  "mid (Chapter 8)": { chapter: 8 },
  "replay after the ending (Chapter 3)": { chapter: 3, cleared: true },
  "cleared, Chapter 14": { chapter: 14, cleared: true },
} as const satisfies Record<string, SaveContents>;

const reportFor = (save: SlotSave, scope: SpoilerScope): PlayLogReport => buildPlayLogReport(save, gateFor(save, scope));
const rowIds = (report: PlayLogReport): string[] => report.rows.map((row) => row.id);
const counts = (report: PlayLogReport): Record<string, string> =>
  Object.fromEntries(report.rows.map((row) => [row.id, `${String(row.done)}/${String(row.total)}`]));
const itemChapters = (row: PlayLogRow): unknown[] => row.items.map((item) => item.chapter);
const inCap = (cap: ChapterNumber) => (chapter: unknown): boolean => typeof chapter === "number" && chapter <= cap;

// Rows whose label names a later system, venue or scene, by the chapter they
// show from: Chadley, odd jobs and discs start in Chapter 3, the dresses are
// first seen in Chapter 9 (and under "seen" a dress row waits for a dress), and
// the Hard row needs a cleared game.
const ROW_CHAPTERS: Readonly<Record<string, ChapterNumber>> = {
  "battle-reports": 3, "odd-jobs": 3, "music-discs": 3, "colosseum": 9, "enemy-skills": 13, "combat-simulator": 16,
  "dresses-cloud": 9, "dresses-tifa": 9, "dresses-aerith": 9, "chapter-14": 14,
};
const DRESS_ROWS = new Set(["dresses-cloud", "dresses-tifa", "dresses-aerith"]);
function expectedRows(cap: ChapterNumber, { scope, cleared }: { readonly scope: "seen" | "missed"; readonly cleared: boolean }): string[] {
  return rowIds(buildPlayLogReport(makeSave({ chapter: 1 }), EVERYTHING))
    .filter((id) => (ROW_CHAPTERS[id] ?? 1) <= cap)
    .filter((id) => !(scope === "seen" && DRESS_ROWS.has(id)))
    .filter((id) => cleared || id !== "hard-chapters");
}
const shownUnder = (cap: ChapterNumber, cleared: boolean) => (item: { readonly chapter: unknown; readonly requiresClear?: boolean }): boolean =>
  inCap(cap)(item.chapter) && (cleared || !item.requiresClear);

for (const [name, contents] of Object.entries(SAVES)) {
  const nothing = makeSave(contents);
  const everything = makeSave({ ...contents, everythingDone: true });
  const cap = contents.chapter;

  test(`${name}: the game's totals and done counts are the same under every scope`, () => {
    for (const save of [nothing, everything]) {
      const all = buildPlayLogReport(save, EVERYTHING);
      for (const scope of SPOILER_SCOPES) {
        const shown = counts(reportFor(save, scope));
        for (const [id, count] of Object.entries(shown)) assert.equal(count, counts(all)[id], `${scope} ${id}`);
      }
    }
  });

  test(`${name}: rows naming a later chapter hide with it under seen and missed; all keeps every row`, () => {
    const cleared = "cleared" in contents && contents.cleared;
    for (const scope of ["seen", "missed"] as const) assert.deepEqual(rowIds(reportFor(nothing, scope)), expectedRows(cap, { scope, cleared }), scope);
    assert.equal(reportFor(nothing, "all").rows.length, 15);
  });

  test(`${name}: seen lists only done items up to the current chapter`, () => {
    assert.ok(reportFor(nothing, "seen").rows.every((row) => row.items.length === 0));
    for (const row of reportFor(everything, "seen").rows) {
      assert.ok(row.items.every((item) => item.done), row.id);
      assert.ok(itemChapters(row).every(inCap(cap)), row.id);
    }
  });

  test(`${name}: missed adds the undone items of those chapters, and nothing after them`, () => {
    for (const row of reportFor(nothing, "missed").rows) {
      assert.ok(itemChapters(row).every(inCap(cap)), row.id);
      const all = buildPlayLogReport(nothing, EVERYTHING).rows.find((candidate) => candidate.id === row.id);
      const cleared = "cleared" in contents && contents.cleared;
      assert.equal(row.items.length, all?.items.filter(shownUnder(cap, cleared)).length, row.id);
    }
  });

  test(`${name}: links to other tabs only where their rows show something`, () => {
    for (const scope of SPOILER_SCOPES) {
      for (const save of [nothing, everything]) {
        const report = reportFor(save, scope);
        const expected = report.rows.filter((row) => row.items.length > 0 && (row.id.startsWith("dresses-") || row.id === "chapter-14"))
          .map((row) => (row.id === "chapter-14" ? "#/choices" : "#/outfits"));
        assert.deepEqual(attributeValues(renderReport(report), "href"), expected, scope);
      }
    }
  });
}

test("all lists every item; the unknown-chapter enemy (Cactuar) and the post-INTERmission one (Weiss) show only there", () => {
  const save = makeSave({ chapter: 18, cleared: true, everythingDone: true });
  const intel = (scope: SpoilerScope): string[] => reportFor(save, scope).rows.find((row) => row.id === "enemy-intel")?.items.map((item) => item.name) ?? [];
  assert.ok(intel("all").includes("Cactuar"));
  assert.equal(intel("all").length, 115);
  for (const scope of ["seen", "missed"] as const) assert.ok(!intel(scope).includes("Cactuar") && !intel(scope).includes("Weiss"), scope);
  assert.equal(intel("seen").length, 113);
  assert.deepEqual(reportFor(save, "all"), buildPlayLogReport(save, EVERYTHING));
});

test("INTERmission-only courses are not Play Log items at all, under any scope", () => {
  const save = makeSave({ chapter: 18, cleared: true, everythingDone: true });
  for (const scope of SPOILER_SCOPES) {
    const names = reportFor(save, scope).rows.flatMap((row) => row.items.map((item) => item.name));
    assert.ok(names.every((itemName) => !itemName.startsWith("Yuffie & Sonon")), scope);
  }
});

test("hard-chapter lines show per chapter: Chapter 3's under a Chapter 3 cap, never Chapter 4's", () => {
  const save = makeSave({ chapter: 3, cleared: true, everythingDone: true });
  const hard = reportFor(save, "seen").rows.find((row) => row.id === "hard-chapters");
  assert.deepEqual(hard?.items.map((item) => item.name), ["Chapter 1: The Destruction of Mako Reactor 1", "Chapter 2: Fateful Encounters", "Chapter 3: Home Sweet Slum"]);
  assert.equal(`${String(hard.done)}/${String(hard.total)}`, "18/18");
});

test("the Battle Log lists enemies whose intel is collected (seen), plus missed ones of the shown chapters (missed)", () => {
  const save = makeSave({ chapter: 8, everythingDone: true });
  const intel = (scope: SpoilerScope) => reportFor(save, scope).rows.find((row) => row.id === "enemy-intel");
  assert.ok(intel("seen")?.items.every((item) => item.done && inCap(8)(item.chapter)));
  const text = renderedText(renderReport(reportFor(save, "seen")));
  assert.match(text, new RegExp(String.raw`Battle Log\s*${String(intel("seen")?.items.length)} enemies defeated`));
  const nothing = makeSave({ chapter: 8 });
  assert.ok(intel("missed") && reportFor(nothing, "missed").rows.find((row) => row.id === "enemy-intel")?.items.every((item) => !item.done));
  assert.match(renderedText(renderReport(reportFor(nothing, "seen"))), /Battle Log\s*0 enemies defeated[\s\S]*Nothing to show for this save\./);
});

test("seen and missed never name a chapter after the current one or a hidden row, and keep the row totals", () => {
  for (const chapter of CHAPTER_NUMBERS) {
    for (const [scope, everythingDone] of [["seen", false], ["seen", true], ["missed", false]] as const) {
      const save = makeSave({ chapter, everythingDone });
      const text = renderedText(renderReport(reportFor(save, scope)));
      const later = CHAPTER_NUMBERS.filter((n) => n > chapter).join("|");
      if (later) assert.doesNotMatch(text, new RegExp(String.raw`(Chapter|Ch) ?(${later})(?!\d)`), `${scope} Chapter ${String(chapter)}`);
      if (chapter < 9) assert.doesNotMatch(text, /Dresses|Colosseum/);
      if (chapter < 13) assert.doesNotMatch(text, /Enemy Skill/);
      if (chapter < 16) assert.doesNotMatch(text, /Shinra Combat Simulation|Combat Simulator/);
      if (chapter < 3) assert.doesNotMatch(text, /Battle Intel|Odd Jobs|Music Discs/);
      else assert.match(text, /Battle Intel Reports Completed\d+ of \/20/);
    }
  }
});

// An item's "how to get" line: its hint, or how to learn an enemy skill.
function hintOf(item: PlayLogRow["items"][number]): string {
  if ("howToLearn" in item) return item.howToLearn;
  return "hint" in item ? item.hint ?? "" : "";
}
const hintLines = (report: PlayLogReport): string[] => report.rows.flatMap((row) => row.items.map(hintOf));

test("missed: hints never name a chapter after the current one, nor its places", () => {
  for (const chapter of [3, 8, 13, 14] as const) {
    const lines = hintLines(reportFor(makeSave({ chapter }), "missed"));
    const later = new RegExp(String.raw`(Chapter|Ch) ?(${CHAPTER_NUMBERS.filter((n) => n > chapter).join("|")})(?!\d)`);
    for (const line of lines) assert.doesNotMatch(line, later, `Chapter ${String(chapter)}`);
    if (chapter < 14) assert.ok(lines.every((line) => !/Corneo's Colosseum|Johnny/.test(line)), `Chapter ${String(chapter)}`);
  }
});

const hintFor = (chapter: ChapterNumber, scope: SpoilerScope, name: string): string[] =>
  reportFor(makeSave({ chapter }), scope).rows.flatMap((row) => row.items.filter((item) => item.name === name).map(hintOf));

test("a hint split by chapter shows the parts within the cap; all shows it whole", () => {
  assert.deepEqual(hintFor(14, "missed", "Self-Destruct"), ["Get hit by a Smogger's or Bomb's self-destruct (Chapter 14)."]);
  assert.deepEqual(hintFor(16, "missed", "Self-Destruct"), ["Get hit by a Smogger's or Bomb's self-destruct (Chapter 14), or in Chadley's combat simulator."]);
  assert.deepEqual(hintFor(14, "all", "Self-Destruct"), ["Get hit by a Smogger's or Bomb's self-destruct (Chapter 14), or in Chadley's combat simulator."]);
  assert.deepEqual(hintFor(15, "missed", "Algid Aura"), ["Get hit by a Cerulean Drake's Icy Aura (Chapter 15)."]);
  assert.deepEqual(hintFor(1, "all", "Algid Aura"),
    ["Get hit by a Cerulean Drake's Icy Aura (Chapter 15). On a cleared save, also Chapter 3 “Just Flew In from the Graveyard” via Chapter Select."]);
});

test("Descendant of Shinobi is a Chapter 8 disc; its Chapter 14 part waits for Chapter 14", () => {
  assert.deepEqual(hintFor(7, "missed", "Descendant of Shinobi"), []);
  assert.deepEqual(hintFor(8, "missed", "Descendant of Shinobi"), ["Ch8: the man by the gramophone near the Sector 5 Undercity Station."]);
  assert.deepEqual(hintFor(14, "missed", "Descendant of Shinobi"), ["Ch8: the man by the gramophone near the Sector 5 Undercity Station; still there in Ch14."]);
});

// The enemy skills "missed" lists for this save, and their hints.
const missedSkills = (save: SlotSave): PlayLogRow["items"] => reportFor(save, "missed").rows.find((row) => row.id === "enemy-skills")?.items ?? [];
const skillNames = (save: SlotSave): string[] => missedSkills(save).map((item) => item.name);
const laterChapter = (chapter: ChapterNumber): RegExp => new RegExp(String.raw`Chapter (${CHAPTER_NUMBERS.filter((n) => n > chapter).join("|") || "none"})(?!\d)`);

test("enemy skills are dated by when a first playthrough can learn them; Bad Breath needs a clear", () => {
  for (let cap = 3; cap <= 13; cap += 1) assert.deepEqual(skillNames(makeSave({ chapter: cap as ChapterNumber })), [], `Chapter ${String(cap)}`);
  assert.deepEqual(skillNames(makeSave({ chapter: 14 })), ["Self-Destruct", "Spirit Siphon"]);
  assert.deepEqual(skillNames(makeSave({ chapter: 15 })), ["Self-Destruct", "Spirit Siphon", "Algid Aura"]);
  assert.deepEqual(skillNames(makeSave({ chapter: 17 })), ["Self-Destruct", "Spirit Siphon", "Algid Aura"]);
  assert.deepEqual(skillNames(makeSave({ chapter: 17, cleared: true })), ["Self-Destruct", "Spirit Siphon", "Algid Aura", "Bad Breath"]);
  const saves = CHAPTER_NUMBERS.flatMap((chapter) => [false, true].map((cleared) => ({ chapter, cleared })));
  for (const { chapter, cleared } of saves) {
    const hints = missedSkills(makeSave({ chapter, cleared })).map(hintOf);
    assert.ok(hints.every((hint) => !laterChapter(chapter).test(hint)), `Chapter ${String(chapter)}: ${hints.join(" | ")}`);
  }
});

test("the Enemy Skill prerequisite names the materia and report only from Chapter 13", () => {
  for (let cap = 3; cap <= 12; cap += 1) {
    const text = renderedText(renderReport(reportFor(makeSave({ chapter: cap as ChapterNumber, cleared: true, everythingDone: true }), "missed")));
    assert.doesNotMatch(text, /Enemy Skill materia|Report 16/, `Chapter ${String(cap)}`);
  }
  const at13 = renderedText(renderReport(reportFor(makeSave({ chapter: 13, cleared: true, everythingDone: true }), "missed")));
  assert.match(at13, /Enemy Skill materia \(Battle Intel Report 16/);
});

const missedText = (chapter: ChapterNumber): string => renderedText(renderReport(reportFor(makeSave({ chapter }), "missed")));

test("Battle Intel 15-20 and the summons they bring wait for Chapter 13", () => {
  const text = missedText;
  assert.doesNotMatch(text(12), /Leviathan|Bahamut|Monster Bio Pt\. 4/);
  assert.match(text(13), /Leviathan/);
  assert.match(text(13), /Bahamut/);
  assert.match(text(13), /Monster Bio Pt\. 4/);
});
