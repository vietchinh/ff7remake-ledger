// Assembles the static site in dist/ (app.css is written there by the Tailwind CLI).
import { cp, mkdir, readdir } from "node:fs/promises";

const SITE_DIR = "dist";
const isBrowserModule = (name) => name.endsWith(".js");

async function copyBrowserModules(fromDir, toDir) {
  await mkdir(toDir, { recursive: true });
  const modules = (await readdir(fromDir)).filter(isBrowserModule);
  await Promise.all(modules.map((name) => cp(`${fromDir}/${name}`, `${toDir}/${name}`)));
  return modules;
}

await mkdir(SITE_DIR, { recursive: true });
await cp("index.html", `${SITE_DIR}/index.html`);
const modules = await copyBrowserModules("src", `${SITE_DIR}/src`);
console.log(`dist/: index.html, app.css, src/{${modules.join(",")}}`);
