// The theme switch: which theme a stored choice plus the system preference
// gives, and that storage failures (private mode, blocked storage) never break it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseThemeChoice, readStoredTheme, resolveTheme, storeTheme, THEME_KEY, type ThemeStorage } from "../../src/app/theme.ts";

function memoryStorage(): ThemeStorage & { readonly items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => { items.set(key, value); },
  };
}

const throwing: ThemeStorage = {
  getItem: () => { throw new DOMException("denied", "SecurityError"); },
  setItem: () => { throw new DOMException("full", "QuotaExceededError"); },
};

test("System (nothing stored) sets no attribute and shows the system's theme, as before", () => {
  assert.deepEqual(resolveTheme(null, false), { choice: "system", attribute: null, shown: "mako-light" });
  assert.deepEqual(resolveTheme(null, true), { choice: "system", attribute: null, shown: "mako-dark" });
  assert.deepEqual(resolveTheme("system", true), { choice: "system", attribute: null, shown: "mako-dark" });
});

test("Light and Dark override the system preference either way", () => {
  for (const prefersDark of [false, true]) {
    assert.deepEqual(resolveTheme("light", prefersDark), { choice: "light", attribute: "mako-light", shown: "mako-light" });
    assert.deepEqual(resolveTheme("dark", prefersDark), { choice: "dark", attribute: "mako-dark", shown: "mako-dark" });
  }
});

test("an unknown or edited stored value falls back to System", () => {
  assert.deepEqual(["", "Dark", "mako-dark", "auto", "undefined"].map((value) => parseThemeChoice(value)), Array.from({ length: 5 }, () => "system"));
  assert.equal(resolveTheme("sepia", true).attribute, null);
});

test("the choice round-trips through storage under one key", () => {
  const storage = memoryStorage();
  assert.equal(storeTheme(storage, "dark"), true);
  assert.deepEqual([...storage.items], [[THEME_KEY, "dark"]]);
  assert.equal(resolveTheme(readStoredTheme(storage), false).shown, "mako-dark");
  assert.equal(readStoredTheme(memoryStorage()), null);
});

test("storage that throws or is missing is tolerated: System on read, false on write", () => {
  assert.equal(readStoredTheme(throwing), null);
  assert.equal(readStoredTheme(null), null);
  assert.equal(storeTheme(throwing, "light"), false);
  assert.equal(storeTheme(null, "light"), false);
  assert.deepEqual(resolveTheme(readStoredTheme(throwing), true), { choice: "system", attribute: null, shown: "mako-dark" });
});
