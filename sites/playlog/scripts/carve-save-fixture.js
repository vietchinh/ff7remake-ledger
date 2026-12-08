// Writes tests/fixtures/real-save.json from a slot save: only the ranges the
// report reads (header, inventory, learned skills, story flags, enemy records).
// Usage: node scripts/carve-save-fixture.js path/to/ff7remake0NN.sav
import { readFileSync, writeFileSync } from "node:fs";
import { carve } from "../tests/save-fixture.js";

const [savePath] = process.argv.slice(2);
if (!savePath) throw new Error("usage: node scripts/carve-save-fixture.js <ff7remake0NN.sav>");
const runs = carve(new Uint8Array(readFileSync(savePath)));
writeFileSync(new URL("../tests/fixtures/real-save.json", import.meta.url), `${JSON.stringify(runs, null, 1)}\n`);
console.log(`${Object.keys(runs).length} runs`);
