// The Play Log under each spoiler scope: every row keeps the game's done/total;
// "seen" lists only done items of chapters up to the current one, "missed"
// adds the undone ones of those chapters, "all" lists everything. Rows naming
// a later chapter (a character's dresses, Chapter 14) hide with it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_NUMBERS, PROGRESS_FLAGS, type ChapterNumber } from "../../../src/core/save-format.ts";
import { requireSlotSave, type SlotSave } from "../../../src/core/save.ts";
import { SPOILER_SCOPES, type SpoilerScope } from "../../../src/core/spoiler-gate.ts";
import { ENEMY_SKILLS, PLAYLOG_LAYOUT } from "../../../src/features/playlog/catalogue.ts";
import { ENEMY_BOOK } from "../../../src/features/playlog/data/enemy-book.ts";
import { MANUSCRIPTS } from "../../../src/features/playlog/data/manuscripts.ts";
import { MUSIC_DISCS } from "../../../src/features/playlog/data/music-discs.ts";
import { buildPlayLogReport, type PlayLogReport, type PlayLogRow } from "../../../src/features/playlog/report.ts";
import { attributeValues, installDocumentShim, renderedText } from "../../fixtures/dom-shim.ts";
import { EVERYTHING, gateFor } from "../../fixtures/gates.ts";
import { makeSlotSave } from "../../fixtures/slot-save.ts";

installDocumentShim();
const { renderReport } = await import("../../../src/features/playlog/view.ts");

const started = (n: ChapterNumber): number => PROGRESS_FLAGS.chapterStartedFirst + n - 1;
const STARTED_FLAGS = new Set(CHAPTER_NUMBERS.map((n) => started(n)));
const EVERY_OTHER_FLAG = Array.from({ length: 0x800 * 8 }, (_, flag) => flag).filter((flag) => !STARTED_FLAGS.has(flag) && flag !== PROGRESS_FLAGS.gameCleared);

interface SaveContents {
  readonly chapter: ChapterNumber;
  readonly cleared?: boolean;
  /** Every story flag, item, enemy bit and skill set: every Play Log item done. */
  readonly everythingDone?: boolean;
}

// A synthetic slot save in `chapter`, with nothing or everything done.
function makeSave({ chapter, cleared = false, everythingDone = false }: SaveContents): SlotSave {
  const flags = [started(chapter), ...(cleared ? [PROGRESS_FLAGS.gameCleared] : []), ...(everythingDone ? EVERY_OTHER_FLAG : [])];
  const bytes = makeSlotSave({ flags, areaByte: chapter - 1 });
  if (!everythingDone) return requireSlotSave(bytes);
  const view = new DataView(bytes.buffer);
  const L = PLAYLOG_LAYOUT;
  [...MANUSCRIPTS.map(([id]) => id), ...MUSIC_DISCS.map(([id]) => id)].forEach((id, i) => {
    view.setUint32(L.inventoryOffset + i * L.inventoryEntrySize + 8, id, true);
    view.setUint32(L.inventoryOffset + i * L.inventoryEntrySize + 12, 1, true);
  });
  ENEMY_SKILLS.forEach(({ id }, i) => { view.setUint32(L.learnedSkillsOffset + i * 4, id, true); });
  ENEMY_BOOK.forEach(([, index]) => {
    view.setUint32(L.enemyRecordsOffset + index * L.enemyRecordSize, 0x7f_ff_ff, true);
    view.setUint32(L.enemyRecordsOffset + index * L.enemyRecordSize + 4, 1, true);
  });
  return requireSlotSave(bytes);
}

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

// Rows that name later content, by the chapter they show from.
const ROW_CHAPTERS: Readonly<Record<string, ChapterNumber>> = { "dresses-tifa": 3, "dresses-aerith": 8, "dresses-cloud": 9, "chapter-14": 14 };
const expectedRows = (cap: ChapterNumber): string[] =>
  rowIds(buildPlayLogReport(makeSave({ chapter: 1 }), EVERYTHING)).filter((id) => (ROW_CHAPTERS[id] ?? 1) <= cap);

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
    for (const scope of ["seen", "missed"] as const) assert.deepEqual(rowIds(reportFor(nothing, scope)), expectedRows(cap), scope);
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
      assert.equal(row.items.length, all?.items.filter((item) => inCap(cap)(item.chapter)).length, row.id);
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

test("all lists every item; the unknown-chapter enemy (Cactuar) shows only there", () => {
  const save = makeSave({ chapter: 18, cleared: true, everythingDone: true });
  const intel = (scope: SpoilerScope): string[] => reportFor(save, scope).rows.find((row) => row.id === "enemy-intel")?.items.map((item) => item.name) ?? [];
  assert.ok(intel("all").includes("Cactuar"));
  assert.equal(intel("all").length, 115);
  assert.ok(!intel("seen").includes("Cactuar"));
  assert.ok(!intel("missed").includes("Cactuar"));
  assert.equal(intel("seen").length, 114);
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
  assert.match(renderedText(renderReport(reportFor(nothing, "seen"))), /Battle Log\s*0 enemies defeated[\s\S]*Nothing here yet\./);
});

test("seen never names a chapter after the current one or a hidden row, and keeps the row totals", () => {
  for (const chapter of CHAPTER_NUMBERS) {
    for (const everythingDone of [false, true]) {
      const save = makeSave({ chapter, everythingDone });
      const text = renderedText(renderReport(reportFor(save, "seen")));
      const later = CHAPTER_NUMBERS.filter((n) => n > chapter).join("|");
      if (later) assert.doesNotMatch(text, new RegExp(String.raw`(Chapter|Ch) ?(${later})(?!\d)`), `Chapter ${String(chapter)}`);
      if (chapter < 9) assert.doesNotMatch(text, /Cloud's Dresses/);
      if (chapter < 8) assert.doesNotMatch(text, /Aerith's Dresses/);
      if (chapter < 3) assert.doesNotMatch(text, /Tifa's Dresses/);
      assert.match(text, /Battle Intel Reports Completed\d+ of \/20/);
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
    const report = reportFor(makeSave({ chapter }), "missed");
    const later = CHAPTER_NUMBERS.filter((n) => n > chapter).join("|");
    const laterChapter = new RegExp(String.raw`(Chapter|Ch) ?(${later})(?!\d)`);
    for (const line of hintLines(report)) assert.doesNotMatch(line, laterChapter, `Chapter ${String(chapter)}`);
    assert.doesNotMatch(renderedText(renderReport(report)), laterChapter, `Chapter ${String(chapter)}`);
    if (chapter < 14) assert.ok(hintLines(report).every((line) => !/Corneo's Colosseum|Johnny/.test(line)), `Chapter ${String(chapter)}`);
  }
});

const hintFor = (chapter: ChapterNumber, scope: SpoilerScope, name: string): string[] =>
  reportFor(makeSave({ chapter }), scope).rows.flatMap((row) => row.items.filter((item) => item.name === name).map(hintOf));

test("a hint split by chapter shows the parts within the cap; all shows it whole", () => {
  assert.deepEqual(hintFor(3, "missed", "Algid Aura"), ["Get hit by a Cerulean Drake's Icy Aura (Chapter 3 “Just Flew In from the Graveyard”)."]);
  assert.deepEqual(hintFor(3, "all", "Algid Aura"), ["Get hit by a Cerulean Drake's Icy Aura (Chapter 3 “Just Flew In from the Graveyard”, or Chapter 15)."]);
  assert.deepEqual(hintFor(8, "missed", "Self-Destruct"), ["Get hit by a Smogger's self-destruct."]);
  assert.deepEqual(hintFor(14, "missed", "Self-Destruct"), ["Get hit by a Smogger's self-destruct (Chapter 14, or Chadley's combat simulator). Also Bomb in Corneo's Colosseum."]);
  assert.deepEqual(hintFor(8, "missed", "Descendant of Shinobi"), [""]);
  assert.deepEqual(hintFor(14, "missed", "Descendant of Shinobi"), ["Ch14: next to Johnny at the Sector 5 Undercity Station."]);
});
