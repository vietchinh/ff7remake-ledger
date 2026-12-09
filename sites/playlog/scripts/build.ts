// Finishes the static site in dist/: the Tailwind CLI has written a minified
// app.css and tsc (tsconfig.build.json) the browser modules in dist/src/*.js.
// This checks that no TypeScript source was published, minifies each module
// on its own (no bundling, so file names, imports and the CSP stay as they
// are) and adds a minified index.html. Readable source lives in the repository.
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

const published = await readdir(SITE_DIR, { recursive: true });
const sources = published.filter((path) => path.endsWith(".ts"));
if (sources.length > 0) throw new Error(`${SITE_DIR}/ must not contain TypeScript sources: ${sources.join(", ")}`);
const scripts = published.filter((path) => path.endsWith(".js"));
await Promise.all(scripts.map(async (path) => { await minifyScript(`${SITE_DIR}/${path}`); }));
await writeIndexHtml();
console.log("dist/ (minified): index.html, app.css, src/**/*.js");
