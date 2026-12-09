// Finishes the static site in dist/: the Tailwind CLI has written a minified
// app.css and tsc (tsconfig.build.json) has emitted src/*.js. This minifies
// those modules one by one (no bundling, so file names, imports and the CSP
// stay as they are), adds a minified index.html, and checks that nothing but
// browser files ended up there. Readable source lives in the repository.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { transform } from "esbuild";
import { minify as minifyHtml } from "html-minifier-terser";

const SITE_DIR = "dist";
const isSourceOnly = (path: string): boolean => /\.(?:ts|map)$/.test(path);
const isScript = (path: string): boolean => path.endsWith(".js");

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

await mkdir(SITE_DIR, { recursive: true });
await writeIndexHtml();
const entries = await readdir(SITE_DIR, { recursive: true });
const files = entries.toSorted((a, b) => a.localeCompare(b));
const leaked = files.filter((path) => isSourceOnly(path));
if (leaked.length > 0) throw new Error(`dist/ must only hold browser files, found: ${leaked.join(", ")}`);
await Promise.all(files.filter((path) => isScript(path)).map(async (path) => { await minifyScript(`${SITE_DIR}/${path}`); }));
console.log(`dist/ (minified): ${files.join(", ")}`);
