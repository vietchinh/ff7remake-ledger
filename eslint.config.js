// Aggressive lint: typescript-eslint strict + stylistic (type-checked), unicorn
// recommended and ESLint's recommended rules, plus a few extras. A rule is
// only turned off or loosened where it fights the project's conventions, and
// each such line says why. Run with `npm run lint` (zero warnings allowed).
import eslint from "@eslint/js";
import { defineConfig } from "eslint/config";
import unicorn from "eslint-plugin-unicorn";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["dist/", "node_modules/", "test-saves/"] },
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  unicorn.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        // This config file is plain JS outside tsconfig.json; it still gets type-aware rules.
        projectService: { allowDefaultProject: ["eslint.config.js"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: { reportUnusedDisableDirectives: "error", noInlineConfig: true },
    rules: {
      eqeqeq: ["error", "always"],
      "no-console": "error",
      "prefer-const": "error",
      "no-param-reassign": ["error", { props: true }],
      complexity: ["error", 10],
      "max-depth": ["error", 3],
      "max-params": ["error", 3],
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-floating-promises": [
        "error",
        // node:test's test() returns a promise the runner itself awaits.
        { allowForKnownSafeCalls: [{ from: "package", package: "node:test", name: ["test", "describe", "it", "suite"] }] },
      ],
      // Numbers in text ("Chapter 3", "at most 2") are the page's own wording.
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // Hex offsets and masks are written lowercase, as in the docs and the game's disassembly.
      "unicorn/number-literal-case": ["error", { hexadecimalValue: "lowercase" }],
      // Hex save offsets stay unbroken (0x42780, as in the docs and hex dumps); decimal numbers still get separators.
      "unicorn/numeric-separators-style": ["error", { hexadecimal: { onlyIfContainsSeparator: true } }],
      // Short conventional names (el, attrs, i, L) are the project's style; renaming them adds churn, not clarity.
      "unicorn/name-replacements": "off",

      // null is the reports' documented "absent" value (upcomingSlot, chapter, yours, plans, route, number, mastery); changing it changes the output.
      "unicorn/no-null": "off",
      // reached, chosen, multiple, done, gameCleared... are fields of the report and catalogue data, which must not change shape.
      "unicorn/consistent-boolean-name": "off",
      // Passing named, typed functions point-free (.some(isSet), .map(chapterCard)) is the project's style.
      "unicorn/no-array-callback-reference": "off",
      // forEach/map/reduce pipelines over named callbacks are the project's style instead of raw loops.
      "unicorn/no-for-each": "off",
      "unicorn/no-array-reduce": "off",
      // Catalogue rows are positional tuples; holes skip the columns a caller doesn't use ([, flag, , name]).
      "unicorn/no-unreadable-array-destructuring": "off",
      // Nested el(...) calls mirror the DOM tree they build; flattening them would hide the structure.
      "unicorn/max-nested-calls": "off",
      // Short docs are one-line JSDoc (/** ... */), longer ones standard JSDoc with * prefixes, as editors expect.
      "unicorn/single-line-block-comment-style": "off",
      "unicorn/no-asterisk-prefix-in-documentation-comments": "off",
    },
  },
  {
    // Catalogues are long lists of game IDs and flag numbers; separators would rewrite hundreds of IDs.
    files: ["src/features/playlog/data/**/*.ts"],
    rules: { "unicorn/numeric-separators-style": "off" },
  },
  {
    // Browser code: the page's modules run in the browser only.
    files: ["src/**/*.ts"],
    languageOptions: { globals: globals.browser },
  },
  {
    // Build scripts, tests and this config run in Node.
    files: ["scripts/**/*.ts", "tests/**/*.ts", "eslint.config.js"],
    languageOptions: { globals: globals.node },
  },
  {
    // main.ts is the one stateful module by design: it keeps the loaded save for re-rendering.
    files: ["src/app/main.ts"],
    rules: { "unicorn/no-top-level-assignment-in-function": "off" },
  },
  {
    // Build scripts report what they wrote.
    files: ["scripts/**/*.ts"],
    rules: { "no-console": "off" },
  },
);
