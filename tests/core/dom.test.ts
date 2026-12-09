// The DOM builder every view shares.
import { test } from "node:test";
import assert from "node:assert/strict";
import { attributeValues, installDocumentShim, renderedText } from "../fixtures/dom-shim.ts";

installDocumentShim();
const { el, icon } = await import("../../src/core/dom.ts");

test("el builds a detached element with class, text, attributes and children", () => {
  const node = el("p", { className: "note", attrs: { title: "t" } }, ["a", el("span", { text: "b" })]);
  assert.equal(renderedText([node]), "ab");
  assert.deepEqual(attributeValues([node], "title"), ["t"]);
  assert.deepEqual(attributeValues([icon("check", "size-5")], "aria-hidden"), ["true"]);
});
