// Every page the app can draw for synthetic saves at every chapter, cleared or
// not, with nothing or everything done, checked as a player would read it:
// under "seen" and "missed" no name past the cap (from the app's own data,
// tests/fixtures/lexicon.ts), nothing that needs a clear on a save that isn't
// cleared, no hint words; and under every scope no "yet" in an empty state.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_NUMBERS, type ChapterNumber } from "../../src/core/save-format.ts";
import { requireSlotSave, type SlotSave } from "../../src/core/save.ts";
import { SPOILER_SCOPES, type SpoilerScope } from "../../src/core/spoiler-gate.ts";
import { attributeValues, elements, installDocumentShim, renderedText } from "../fixtures/dom-shim.ts";
import { forbiddenTerms } from "../fixtures/lexicon.ts";
import { ENEMY_SKILLS } from "../../src/features/playlog/catalogue.ts";
import { BATTLE_REPORTS } from "../../src/features/playlog/data/battle-reports.ts";
import { WEAPONS } from "../../src/features/playlog/data/weapons.ts";
import { makeSlotSave } from "../fixtures/slot-save.ts";
import { makeSave } from "../features/playlog/save-fixtures.ts";

installDocumentShim();
const { renderTab, shownTabs, tabLink } = await import("../../src/app/tabs.ts");

interface Case {
  readonly name: string;
  readonly save: SlotSave;
  /** The chapter cap; 0 for a save with no chapter. */
  readonly cap: number;
  readonly cleared: boolean;
}

const CASES: readonly Case[] = [
  ...CHAPTER_NUMBERS.flatMap((chapter: ChapterNumber) => [false, true].flatMap((cleared) => [false, true].map((everythingDone) => ({
    name: `Chapter ${String(chapter)}${cleared ? ", cleared" : ""}${everythingDone ? ", everything done" : ""}`,
    save: makeSave({ chapter, cleared, everythingDone }),
    cap: chapter,
    cleared,
  })))),
  { name: "no chapter", save: requireSlotSave(makeSlotSave({ areaByte: 18, flags: [1010, 6244] })), cap: 0, cleared: true },
];

const ATTRIBUTES = ["title", "aria-label", "href"];

// Every text node on its own line, so names in neighbouring elements ("Sentry Gun Prototype" + "Areas:") never run together.
const textNodes = (nodes: readonly (Node | string)[]): string =>
  [...nodes.filter((node) => typeof node === "string"), ...elements(nodes).flatMap((node) => node.children.filter((child) => typeof child === "string"))].join("\n");

// Everything a player can read or a screen reader announce on one page: the nav and the tab's content, with layouts.
function pages(save: SlotSave, spoilerScope: SpoilerScope): string[] {
  const tabs = shownTabs(save, spoilerScope);
  const nav = tabs.map((tab) => tabLink(tab));
  return tabs.flatMap((tab) => (["mosaic", "timeline"] as const).map((layout) => {
    const nodes = [...nav, ...renderTab(tab, save, { spoilerScope, layout })];
    return [textNodes(nodes), ...ATTRIBUTES.flatMap((name) => attributeValues(nodes, name))].join("\n");
  }));
}

// "left" as in "what's left" (not "left of the Honeybee Inn", a direction in a hint).
const HINT_WORDS = [/\bmore\b/i, /\bremaining\b/i, /\bleft\b(?! of)/i, /\btotal\b/i];

// The game's own item texts ("Strike three or more enemies.") use these words as plain quantities, not as hints.
const GAME_TEXTS = [
  ...WEAPONS.map(([, , , mastery]) => mastery), ...BATTLE_REPORTS.map(([, , , condition]) => condition), ...ENEMY_SKILLS.map(({ description }) => description),
];
const appText = (text: string): string => GAME_TEXTS.reduce((rest, gameText) => rest.replaceAll(gameText, ""), text);

test("seen and missed: no name past the cap, nothing that needs a clear before one, no hint words", () => {
  for (const { name, save, cap, cleared } of CASES) {
    for (const scope of ["seen", "missed"] as const) {
      const texts = pages(save, scope);
      assert.deepEqual([...new Set(texts.flatMap((text) => forbiddenTerms(text, { cap, cleared })))], [], `${name}, ${scope}`);
      for (const pattern of HINT_WORDS) assert.ok(texts.every((text) => !pattern.test(appText(text))), `${name}, ${scope}: ${String(pattern)}`);
    }
  }
});

// Status markers on items already shown say "not done", and the INTERmission notice is the one the user chose to keep.
const ALLOWED_YET = ["INTERmission saves aren't supported yet.", "Not chosen yet", "Not in Enemy Intel yet", "nobody yet"];

const withoutAllowed = (text: string): string => ALLOWED_YET.reduce((rest, phrase) => rest.replaceAll(phrase, ""), text);

test("every scope: no 'yet' outside the INTERmission notice and the status markers", () => {
  const nothingSaved = SPOILER_SCOPES.flatMap((scope) => shownTabs(null, scope).map((tab) => renderedText(renderTab(tab, null, { spoilerScope: scope, layout: "mosaic" }))));
  const texts = [...nothingSaved, ...CASES.flatMap(({ save }) => SPOILER_SCOPES.flatMap((scope) => pages(save, scope)))];
  const offending = texts.map(withoutAllowed).filter((text) => /\byet\b/i.test(text));
  assert.deepEqual(offending.map((text) => /[^\n]*\byet\b[^\n]*/i.exec(text)?.[0]), []);
});
