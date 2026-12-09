// Aggressive lint: typescript-eslint strict + stylistic (type-checked),
// unicorn recommended and ESLint's recommended rules, plus a few extras.
// A rule is only turned off where it fights the project's conventions, and
// each such line says why.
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
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-floating-promises": [
        "error",
        // node:test's test() returns a promise the runner itself awaits.
        { allowForKnownSafeCalls: [{ from: "package", package: "node:test", name: ["test", "describe", "it", "suite"] }] },
      ],
      // Numbers in text ("Chapter 3", "at most 2") are the page's own wording.
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // Hex save offsets are written as the save-format docs write them (0x42780).
      "unicorn/numeric-separators-style": ["error", { hexadecimal: { onlyIfContainsSeparator: true } }],
      // `el` is the DOM builder every line of view.ts calls; `element` would only add noise.
      "unicorn/name-replacements": ["error", { allowList: { el: true } }],

      // null is the report's documented "absent" value (yours, plans, route, inProgressChapter); tests and the view read it.
      "unicorn/no-null": "off",
      // reached, chosen, multiple, gameCleared... are fields of the report and catalogue data, which must not change shape.
      "unicorn/consistent-boolean-name": "off",
      // Passing named, typed functions point-free (.some(isSet), .map(chapterCard)) is the project's style.
      "unicorn/no-array-callback-reference": "off",
      // Nested el(...) calls mirror the DOM tree they build; flattening them would hide the structure.
      "unicorn/max-nested-calls": "off",
      // Short type docs are one-line JSDoc (/** ... */), longer ones standard JSDoc with * prefixes, as editors expect.
      "unicorn/single-line-block-comment-style": "off",
      "unicorn/no-asterisk-prefix-in-documentation-comments": "off",
    },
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
    files: ["src/main.ts"],
    rules: { "unicorn/no-top-level-assignment-in-function": "off" },
  },
  {
    // Build scripts report what they wrote.
    files: ["scripts/**/*.ts"],
    rules: { "no-console": "off" },
  },
);
