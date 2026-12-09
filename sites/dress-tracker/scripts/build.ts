// Finishes the static site in dist/: the Tailwind CLI has written app.css and
// tsc (tsconfig.build.json) has emitted src/*.js; this adds index.html and
// checks that nothing but browser files ended up there.
import { cp, mkdir, readdir } from "node:fs/promises";

const SITE_DIR = "dist";
const isSourceOnly = (path: string): boolean => /\.(?:ts|map)$/.test(path);

await mkdir(SITE_DIR, { recursive: true });
await cp("index.html", `${SITE_DIR}/index.html`);
const entries = await readdir(SITE_DIR, { recursive: true });
const files = entries.toSorted((a, b) => a.localeCompare(b));
const leaked = files.filter((path) => isSourceOnly(path));
if (leaked.length > 0) throw new Error(`dist/ must only hold browser files, found: ${leaked.join(", ")}`);
console.log(`dist/: ${files.join(", ")}`);
