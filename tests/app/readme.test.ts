// The README is what the page's "How it works" link opens, so a first-time
// player may read its top: the spoiler warning comes first, and nothing above
// the first section (or in any docs warning line) names later content.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
const DOCS = new URL("../../docs/", import.meta.url);
const LATER = [/dress/i, /Wall Market/i, /Corneo/i, /Chapter 14/i, /night visit/i, /\bnine\b/i, /Sephiroth/i, /\bHard\b/, /Chapter Select/i];

const assertNoLaterContent = (text: string, where: string): void => {
  for (const pattern of LATER) assert.doesNotMatch(text, pattern, `${where}: ${String(pattern)}`);
};

test("README: the spoiler warning is right under the title", () => {
  const [, line2 = "", line3 = ""] = readme.split("\n", 3);
  assert.ok(line2.includes("Spoiler warning") || line3.includes("Spoiler warning"));
});

test("README: nothing above the first section names later content", () => {
  assertNoLaterContent(readme.slice(0, readme.indexOf("\n## ")), "README top");
});

test("docs: each spoiler warning line names nothing itself", () => {
  const files = readdirSync(DOCS).filter((name) => name.endsWith(".md"));
  assert.ok(files.length > 0);
  for (const name of files) {
    const warnings = readFileSync(new URL(name, DOCS), "utf8").split("\n").filter((line) => line.includes("Spoiler warning"));
    assert.ok(warnings.length > 0, name);
    for (const line of warnings) assertNoLaterContent(line, name);
  }
});
