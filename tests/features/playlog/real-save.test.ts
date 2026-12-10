// Real-save checks. Expected values are what the in-game Play Log screen showed
// for the user's save on 2026-12-08 (read from the rendered strings in game memory).
// tests/fixtures/real-save.json holds only the ranges the report reads from that
// save (zeros elsewhere), so this runs in CI; the full save in test-saves/ is
// git-ignored and only checked when present.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chapterLabel, requireSlotSave } from "../../../src/core/save.ts";
import { buildPlayLogReport, type PlayLogReport } from "../../../src/features/playlog/report.ts";
import { carve, parseFixture, rebuild } from "../../fixtures/save-fixture.ts";
import { EVERYTHING } from "../../fixtures/gates.ts";

const IN_GAME = [
  "19/20", "11/11", "6/15", "26/26", "111/115", "92/115", "3/4", "13/56", "31/31", "24/24",
  "3/3", "3/3", "3/3", "1/3", "1/18",
];
const FIXTURE = parseFixture(readFileSync(new URL("../../fixtures/real-save.json", import.meta.url), "utf8"));
const SAVE = new URL("../../../test-saves/ff7remake011-2026-12-07.sav", import.meta.url);
const summaries = (report: PlayLogReport): string[] => report.rows.map((row) => `${String(row.done)}/${String(row.total)}`);

test("real-save fixture matches the in-game Play Log", () => {
  const save = requireSlotSave(rebuild(FIXTURE));
  const report = buildPlayLogReport(save, EVERYTHING);
  assert.deepEqual(summaries(report), IN_GAME);
  assert.equal(report.story, "main");
  assert.equal(chapterLabel(save), "Chapter 10");
});

test("decoding works for a Uint8Array view with a non-zero (unaligned) byteOffset", () => {
  const save = requireSlotSave(rebuild(FIXTURE));
  const backing = new Uint8Array(save.length + 13);
  backing.set(save, 5);
  const view = backing.subarray(5, 5 + save.length);
  assert.equal(view.byteOffset, 5);
  assert.deepEqual(buildPlayLogReport(requireSlotSave(view), EVERYTHING), buildPlayLogReport(save, EVERYTHING));
});

test("full real save: matches the in-game Play Log and the fixture carved from it",
  { skip: !existsSync(SAVE) && "no test save" }, () => {
    const bytes = new Uint8Array(readFileSync(SAVE));
    const report = buildPlayLogReport(requireSlotSave(bytes), EVERYTHING);
    assert.deepEqual(summaries(report), IN_GAME);
    assert.deepEqual(buildPlayLogReport(requireSlotSave(rebuild(carve(bytes))), EVERYTHING), report);
    assert.deepEqual(carve(bytes), FIXTURE);
  });
