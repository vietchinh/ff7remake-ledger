// Flat config: type-checked typescript-eslint (strict + stylistic), unicorn and
// @eslint/js, plus extra rules. Every rule turned off below says why.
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
        projectService: { allowDefaultProject: ["eslint.config.js"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      eqeqeq: "error",
      "no-console": "error",
      "prefer-const": "error",
      "no-param-reassign": "error",
      complexity: ["error", 10],
      "max-depth": ["error", 3],
      "max-params": ["error", 3],
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-floating-promises": [
        "error",
        // node:test runs every test() it is given; awaiting them is not needed.
        { allowForKnownSafeCalls: [{ from: "package", package: "node:test", name: ["test", "suite", "describe", "it"] }] },
      ],

      // null is a real value in the data model: upcomingSlot null = "no choice made yet".
      "unicorn/no-null": "off",
      // Nested el(...) calls in view.ts mirror the DOM tree they build; flattening them hides its shape.
      "unicorn/max-nested-calls": "off",
      // The project writes short JSDoc on one line (/** ... */); expanding each to three lines adds noise.
      "unicorn/single-line-block-comment-style": "off",
      // el() is the DOM-builder helper used throughout view.ts; other abbreviations are still reported.
      "unicorn/name-replacements": ["error", { allowList: { el: true } }],
      // Save offsets stay unseparated (0x42780) so they match the docs and hex dumps; decimals still need separators.
      "unicorn/numeric-separators-style": ["error", { hexadecimal: { onlyIfContainsSeparator: true } }],
    },
  },
  {
    files: ["src/**/*.ts"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["scripts/**/*.ts", "tests/**/*.ts", "eslint.config.js"],
    languageOptions: { globals: globals.node },
  },
  {
    // Build scripts report what they did on the terminal.
    files: ["scripts/**/*.ts"],
    rules: { "no-console": "off" },
  },
);
