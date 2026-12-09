// Writes tests/fixtures/real-save.json from a slot save: only the ranges the
// report reads (header, inventory, learned skills, story flags, enemy records).
// Usage: node scripts/carve-save-fixture.ts path/to/ff7remake0NN.sav
import { readFileSync, writeFileSync } from "node:fs";
import { carve } from "../tests/fixtures/save-fixture.ts";

const [savePath] = process.argv.slice(2);
if (!savePath) throw new Error("usage: node scripts/carve-save-fixture.ts <ff7remake0NN.sav>");
const runs = carve(new Uint8Array(readFileSync(savePath)));
writeFileSync(new URL("../tests/fixtures/real-save.json", import.meta.url), `${JSON.stringify(runs, null, 1)}\n`);
console.log(`${String(Object.keys(runs).length)} runs`);
