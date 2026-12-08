// Optional check against a real save (test-saves/ is git-ignored, so this is
// skipped in CI). Expected values are what the in-game Play Log screen showed
// for this save on 2026-12-08 (read from the rendered strings in game memory).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { buildPlayLogReport } from "../src/playlog-report.js";

const SAVE = new URL("../test-saves/ff7remake011-2026-12-07.sav", import.meta.url);

test("real save matches the in-game Play Log", { skip: !existsSync(SAVE) && "no test save" }, () => {
  const report = buildPlayLogReport(new Uint8Array(readFileSync(SAVE)));
  assert.deepEqual(report.rows.map((row) => `${row.done}/${row.total}`), [
    "19/20", "11/11", "6/15", "26/26", "111/115", "92/115", "3/4", "13/56", "31/31", "24/24",
    "3/3", "3/3", "3/3", "1/3", "1/18",
  ]);
});
