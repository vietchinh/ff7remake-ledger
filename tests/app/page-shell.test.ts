// The static page around the report: its visible words must not hint at
// unseen content either, and its CSP must stay strict.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const visibleText = html
  .replace(/<head>[\s\S]*<\/head>/, "")
  .replaceAll(/<svg[\s\S]*?<\/svg>/g, "")
  .replaceAll(/<[^>]+>/g, " ");
const labels = Array.from(html.matchAll(/aria-label="([^"]*)"/g), (match) => match[1]).join("\n");

const NEVER = [/\bsix\b/i, /\bmore\b/i, /\bremaining\b/i, /\bleft\b/i, /\btotal\b/i, /dress/i];

test("page words and control labels carry no hints", () => {
  for (const pattern of NEVER) assert.doesNotMatch(`${visibleText}\n${labels}`, pattern);
});

test("display controls are labelled: view options with visible text, spoiler switch and its hint", () => {
  assert.match(html, /aria-labelledby="layout-label"/);
  const options = Array.from(html.matchAll(/<label class="view-option[^"]*">[\s\S]*?value="(\w+)"[\s\S]*?<span>([^<]+)<\/span>/g), (match) => `${match[1] ?? ""}=${match[2] ?? ""}`);
  assert.deepEqual(options, ["dropdowns=List", "timeline=Timeline"]);
  assert.match(html, /id="show-all" type="checkbox" role="switch"/);
  assert.match(html, /aria-describedby="show-all-hint"/);
  assert.match(visibleText, /Show chapters ahead of you too/);
});

test("CSP stays strict: no inline styles or scripts, no outside fonts or connections", () => {
  assert.match(html, /default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; img-src data:; font-src 'none'/);
  assert.doesNotMatch(html, /\sstyle="/);
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)/);
});
