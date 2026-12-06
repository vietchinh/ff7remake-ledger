// Assembles the static site in dist/ (app.css is written there by the Tailwind CLI).
import { cp, mkdir } from "node:fs/promises";

const SITE_DIR = "dist";
const isBrowserModuleOrDir = (path) => !path.includes(".") || path.endsWith(".js");

await mkdir(SITE_DIR, { recursive: true });
await cp("index.html", `${SITE_DIR}/index.html`);
await cp("src", `${SITE_DIR}/src`, { recursive: true, filter: (source) => isBrowserModuleOrDir(source.replace(/^src\/?/, "")) });
console.log("dist/: index.html, app.css, src/**/*.js");
