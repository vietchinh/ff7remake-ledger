// The DOM builder every view shares.
import { test } from "node:test";
import assert from "node:assert/strict";
import { describeFile } from "../../src/core/file-info.ts";
import { attributeValues, installDocumentShim, renderedText } from "../fixtures/dom-shim.ts";

installDocumentShim();
const { el, svgIcon } = await import("../../src/core/dom.ts");

test("el builds a detached element with class, text, attributes and children", () => {
  const node = el("p", { className: "note", attrs: { title: "t" } }, ["a", el("span", { text: "b" })]);
  assert.equal(renderedText([node]), "ab");
  assert.deepEqual(attributeValues([node], "title"), ["t"]);
  assert.deepEqual(attributeValues([svgIcon("M0 0", "size-5")], "aria-hidden"), ["true"]);
});

test("describeFile formats the save time with the caller's format", () => {
  const format = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  assert.deepEqual(describeFile({ name: "ff7remake011.sav", lastModified: Date.UTC(2026, 11, 10, 14, 5) }, format),
    { name: "ff7remake011.sav", modifiedText: "10 Dec 2026, 14:05" });
});
