// The loaded file as the page shell describes it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { describeFile } from "../../src/app/file-info.ts";

test("describeFile formats the save time with the caller's format", () => {
  const format = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  assert.deepEqual(describeFile({ name: "ff7remake011.sav", lastModified: Date.UTC(2026, 11, 10, 14, 5) }, format),
    { name: "ff7remake011.sav", modifiedText: "10 Dec 2026, 14:05" });
});
