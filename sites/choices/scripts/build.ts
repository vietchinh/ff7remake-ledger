// Finishes the static site in dist/: app.css is written there by the Tailwind
// CLI and dist/src/**/*.js by `tsc -p tsconfig.build.json`. This copies the
// page and checks that only browser files ship (the CSP blocks fetch(), so all
// data ships as ES modules, and the browser can't run TypeScript).
import { cp, readdir } from "node:fs/promises";

const SITE_DIR = "dist";

const files = await readdir(SITE_DIR, { recursive: true });
const typeScript = files.filter((path) => path.endsWith(".ts"));
if (typeScript.length > 0) throw new Error(`${SITE_DIR}/ must not contain TypeScript: ${typeScript.join(", ")}`);
if (!files.includes("src/main.js")) throw new Error(`${SITE_DIR}/src/main.js is missing; run tsc -p tsconfig.build.json first.`);

await cp("index.html", `${SITE_DIR}/index.html`);
const modules = files.filter((path) => path.startsWith("src/") && path.endsWith(".js")).map((path) => path.slice("src/".length));
console.log(`${SITE_DIR}/: index.html, app.css, src/{${modules.join(",")}}`);
