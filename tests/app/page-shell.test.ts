// The static page shell around every tab: its visible words must not hint at
// unseen Choices content either (it stays on screen on the Choices tab), and
// its CSP must stay strict.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const visibleText = html
  .replace(/<head>[\s\S]*<\/head>/, "")
  .replaceAll(/<!--[\s\S]*?-->/g, "")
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

test("theme switch: one labelled radio group, System (the default), Light, Dark", () => {
  assert.match(html, /role="radiogroup" aria-label="Theme"/);
  const options = Array.from(html.matchAll(/name="theme" value="(\w+)"( checked)?>[\s\S]*?<span class="sr-only">([^<]+)<\/span>/g), (match) => `${match[1] ?? ""}=${match[3] ?? ""}${match[2] ? " (checked)" : ""}`);
  assert.deepEqual(options, ["system=System (checked)", "light=Light", "dark=Dark"]);
});

test("CSP stays strict: no inline styles or scripts, no outside fonts or connections", () => {
  assert.match(html, /default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; img-src data:; font-src 'none'/);
  assert.doesNotMatch(html, /\sstyle="/);
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)/);
});

test("one page: the Ledger title, three hash-routed tabs, one spoiler switch, the disclaimer", () => {
  assert.match(html, /<title>FF7Remake Ledger<\/title>/);
  const tabs = Array.from(html.matchAll(/<a class="tab[^"]*" href="(#\/\w+)" data-tab="(\w+)"[^>]*>([^<]+)<\/a>/g), (match) => match.slice(1).join(" "));
  assert.deepEqual(tabs, ["#/playlog playlog Play Log", "#/choices choices Choices", "#/outfits outfits Outfits"]);
  assert.equal(html.match(/role="switch"/g)?.length, 1);
  assert.equal(html.match(/type="file"/g)?.length, 1);
  assert.match(visibleText, /Unofficial fan tool, not affiliated with Square Enix\. GPL-3\.0\./);
  assert.match(visibleText, /Where is my save file\?/);
  assert.match(html, /<a class="[^"]*" href="https:\/\/github\.com\/vietchinh\/ff7remake-ledger" rel="noopener">How it works ↗<\/a>/);
});
