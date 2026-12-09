// Finishes the static site in dist/: the Tailwind CLI has written app.css and
// tsc (tsconfig.build.json) the browser modules in dist/src/*.js; this adds
// index.html and checks that no TypeScript source was published.
import { cp, readdir } from "node:fs/promises";

const SITE_DIR = "dist";

await cp("index.html", `${SITE_DIR}/index.html`);
const published = await readdir(SITE_DIR, { recursive: true });
const sources = published.filter((path) => path.endsWith(".ts"));
if (sources.length > 0) throw new Error(`${SITE_DIR}/ must not contain TypeScript sources: ${sources.join(", ")}`);
console.log("dist/: index.html, app.css, src/**/*.js");
