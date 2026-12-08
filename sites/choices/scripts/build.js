// Assembles the static site in dist/ (app.css is written there by the Tailwind CLI).
// Copies every browser module under src/ recursively (including src/data/),
// because the CSP blocks fetch() and all data ships as ES modules.
import { cp, mkdir, readdir } from "node:fs/promises";

const SITE_DIR = "dist";
const isBrowserModule = (entry) => entry.isFile() && entry.name.endsWith(".js");

async function listModules(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries.filter(isBrowserModule).map((entry) => `${entry.parentPath}/${entry.name}`.slice(dir.length + 1));
}

await mkdir(SITE_DIR, { recursive: true });
await cp("index.html", `${SITE_DIR}/index.html`);
const modules = await listModules("src");
await Promise.all(modules.map((path) => cp(`src/${path}`, `${SITE_DIR}/src/${path}`, { recursive: true })));
console.log(`dist/: index.html, app.css, src/{${modules.join(",")}}`);
