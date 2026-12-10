// The static page shell around every tab: its visible words must not hint at
// unseen content either (they stay on screen on every tab, whatever the
// spoiler scope), and its CSP must stay strict.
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

test("display controls are labelled: View is Mosaic (the default) or Timeline, each checked like the other switches; spoiler scope with its group label and hint", () => {
  assert.match(html, /aria-labelledby="layout-label"/);
  const options = Array.from(
    html.matchAll(/<label class="view-option[^"]*has-checked:btn-secondary">\s*<input class="peer sr-only" type="radio" name="layout" value="(\w+)"( checked)?>\s*<svg class="hidden[^"]*peer-checked:block"[\s\S]*?<span>([^<]+)<\/span>/g),
    (match) => `${match[1] ?? ""}=${match[3] ?? ""}${match[2] ? " (checked)" : ""}`,
  );
  assert.deepEqual(options, ["mosaic=Mosaic (checked)", "timeline=Timeline"]);
  assert.match(html, /<span id="spoiler-label"[^>]*>Show<\/span>/);
  assert.match(html, /role="radiogroup" aria-labelledby="spoiler-label" aria-describedby="spoiler-hint"/);
  assert.match(html, /<span id="spoiler-hint"[^>]*>Everything includes spoilers<\/span>/);
});

test("spoiler scope: one radio group, What I've seen (the default), What I missed, Everything, each checked like View", () => {
  const options = Array.from(
    html.matchAll(/<label class="spoiler-option[^"]*has-checked:btn-secondary">\s*<input class="peer sr-only" type="radio" name="spoiler-scope" value="(\w+)"( checked)?>\s*<svg class="hidden[^"]*peer-checked:block"[\s\S]*?<span>([^<]+)<\/span>/g),
    (match) => `${match[1] ?? ""}=${match[3] ?? ""}${match[2] ? " (checked)" : ""}`,
  );
  assert.deepEqual(options, ["seen=What I've seen (checked)", "missed=What I missed", "all=Everything"]);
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

test("one page: the Ledger title, a nav that main.ts fills with the tabs, one spoiler control, the disclaimer", () => {
  assert.match(html, /<title>FF7Remake Ledger<\/title>/);
  assert.match(html, /<nav aria-label="Sections">\s*<div id="tab-list" class="tabs tabs-box[^"]*"><\/div>\s*<\/nav>/);
  assert.equal(html.match(/name="spoiler-scope"/g)?.length, 3);
  assert.doesNotMatch(html, /role="switch"/);
  assert.equal(html.match(/type="file"/g)?.length, 1);
  assert.match(visibleText, /Unofficial fan tool, not affiliated with Square Enix\. GPL-3\.0\./);
  assert.match(visibleText, /Where is my save file\?/);
  assert.match(html, /<a class="[^"]*" href="https:\/\/github\.com\/vietchinh\/ff7remake-ledger" rel="noopener">How it works ↗<\/a>/);
});

test("the page names no tab that can be hidden: no 'outfit' in its text, labels, meta description or comments", () => {
  assert.doesNotMatch(html, /outfit/i);
  assert.match(html, /<meta name="description" content="Your FINAL FANTASY VII REMAKE INTERGRADE \(PC\) save, read in your browser: the in-game Play Log and your choices, chapter by chapter\. Spoiler-safe by default\. Never uploaded\.">/);
  assert.match(visibleText, /Load a FINAL FANTASY VII REMAKE INTERGRADE \(PC\) save to see its Play Log and your choices, chapter by chapter\. The file is read in your browser and never uploaded\./);
});
