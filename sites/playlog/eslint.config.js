// Aggressive lint: typescript-eslint strict + stylistic (type-checked), unicorn,
// @eslint/js recommended, plus a few extra rules. Every rule turned off or
// loosened below says why. Run with `npm run lint` (zero warnings allowed).
import eslint from "@eslint/js";
import { defineConfig } from "eslint/config";
import unicorn from "eslint-plugin-unicorn";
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
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      eqeqeq: "error",
      "no-console": "error",
      "prefer-const": "error",
      "no-param-reassign": ["error", { props: true }],
      complexity: ["error", 10],
      "max-depth": ["error", 3],
      "max-params": ["error", 3],
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      // node:test's test() returns a promise the runner itself tracks.
      "@typescript-eslint/no-floating-promises": ["error", {
        allowForKnownSafeCalls: [{ from: "package", package: "node:test", name: ["test", "describe", "it", "suite"] }],
      }],

      // Hex offsets and masks are written lowercase, as in the docs and the game's disassembly.
      "unicorn/number-literal-case": ["error", { hexadecimalValue: "lowercase" }],
      // Hex offsets stay unbroken (0x42f94, as in the docs); decimal numbers still get separators.
      "unicorn/numeric-separators-style": ["error", { hexadecimal: { onlyIfContainsSeparator: true } }],
      // The report's JSON values use null for "none" (chapterLabel, number, mastery); changing that changes the output.
      "unicorn/no-null": "off",
      // Project style: forEach/map/reduce pipelines over named callbacks instead of raw loops.
      "unicorn/no-for-each": "off",
      "unicorn/no-array-reduce": "off",
      // Short conventional names (el, attrs, i, L) are the project's style; renaming them adds churn, not clarity.
      "unicorn/name-replacements": "off",
      // Catalogue rows are positional tuples; holes skip the columns a caller doesn't use ([, flag, , name]).
      "unicorn/no-unreadable-array-destructuring": "off",
      // One-line /** … */ doc comments and " * "-prefixed multi-line ones are the project's (and TSDoc's) style.
      "unicorn/single-line-block-comment-style": "off",
      "unicorn/no-asterisk-prefix-in-documentation-comments": "off",
    },
  },
  {
    // Catalogues are long lists of game IDs and flag numbers; separators would rewrite hundreds of IDs.
    files: ["src/data/**/*.ts"],
    rules: { "unicorn/numeric-separators-style": "off" },
  },
  {
    // Command-line tools report what they wrote.
    files: ["scripts/**/*.ts"],
    rules: { "no-console": "off" },
  },
  {
    // The config itself is plain JavaScript outside the TypeScript project, so it gets the untyped rules only.
    files: ["eslint.config.js"],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
