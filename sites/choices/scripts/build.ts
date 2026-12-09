// Finishes the static site in dist/: app.css is written there (minified) by the
// Tailwind CLI and dist/src/**/*.js by `tsc -p tsconfig.build.json`. This checks
// that only browser files ship (the CSP blocks fetch(), so all data ships as ES
// modules, and the browser can't run TypeScript), minifies each module on its
// own (no bundling, so file names, imports and the CSP stay as they are) and
// adds a minified index.html. Readable source lives in the repository.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { transform } from "esbuild";
import { minify as minifyHtml } from "html-minifier-terser";

const SITE_DIR = "dist";

async function minifyScript(path: string): Promise<void> {
  const source = await readFile(path, "utf8");
  const { code } = await transform(source, { minify: true, format: "esm", target: "es2024", legalComments: "none" });
  await writeFile(path, code);
}

async function writeIndexHtml(): Promise<void> {
  const html = await readFile("index.html", "utf8");
  const minified = await minifyHtml(html, {
    collapseWhitespace: true,
    conservativeCollapse: true,
    removeComments: true,
    removeRedundantAttributes: true,
    useShortDoctype: true,
  });
  await writeFile(`${SITE_DIR}/index.html`, minified);
}

const files = await readdir(SITE_DIR, { recursive: true });
const typeScript = files.filter((path) => path.endsWith(".ts"));
if (typeScript.length > 0) throw new Error(`${SITE_DIR}/ must not contain TypeScript: ${typeScript.join(", ")}`);
if (!files.includes("src/main.js")) throw new Error(`${SITE_DIR}/src/main.js is missing; run tsc -p tsconfig.build.json first.`);

const scripts = files.filter((path) => path.startsWith("src/") && path.endsWith(".js"));
await Promise.all(scripts.map(async (path) => { await minifyScript(`${SITE_DIR}/${path}`); }));
await writeIndexHtml();
const modules = scripts.map((path) => path.slice("src/".length));
console.log(`${SITE_DIR}/ (minified): index.html, app.css, src/{${modules.join(",")}}`);
