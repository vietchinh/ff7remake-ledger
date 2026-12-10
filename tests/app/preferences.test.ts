// The remembered choices: which theme a stored choice plus the system
// preference gives, the spoiler-safe default scope, and that storage failures
// (private mode, blocked storage) never break either.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseSpoilerScope, parseThemeChoice, PREFERENCE_KEYS, readPreference, resolveTheme, storePreference, type PreferenceStorage,
} from "../../src/app/preferences.ts";

function memoryStorage(): PreferenceStorage & { readonly items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => { items.set(key, value); },
  };
}

const throwing: PreferenceStorage = {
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

test("an unknown or edited stored value falls back to the default: System, or the seen scope", () => {
  assert.deepEqual(["", "Dark", "mako-dark", "auto", "undefined"].map((value) => parseThemeChoice(value)), Array.from({ length: 5 }, () => "system"));
  assert.equal(resolveTheme("sepia", true).attribute, null);
  assert.deepEqual(["seen", "missed", "all"].map((value) => parseSpoilerScope(value)), ["seen", "missed", "all"]);
  assert.deepEqual([null, undefined, "", "everything", "ALL", "true"].map((value) => parseSpoilerScope(value)), Array.from({ length: 6 }, () => "seen"));
});

test("each choice round-trips through storage under its own key", () => {
  const storage = memoryStorage();
  assert.equal(readPreference(storage, "theme"), null);
  assert.equal(storePreference(storage, "theme", "dark"), true);
  assert.equal(storePreference(storage, "spoilerScope", "missed"), true);
  assert.deepEqual([...storage.items], [[PREFERENCE_KEYS.theme, "dark"], [PREFERENCE_KEYS.spoilerScope, "missed"]]);
  assert.equal(resolveTheme(readPreference(storage, "theme"), false).shown, "mako-dark");
  assert.equal(parseSpoilerScope(readPreference(storage, "spoilerScope")), "missed");
});

test("storage that throws or is missing is tolerated: the defaults on read, false on write", () => {
  for (const storage of [throwing, null]) {
    assert.equal(readPreference(storage, "theme"), null);
    assert.equal(parseSpoilerScope(readPreference(storage, "spoilerScope")), "seen");
    assert.equal(storePreference(storage, "theme", "light"), false);
    assert.equal(storePreference(storage, "spoilerScope", "all"), false);
  }
  assert.deepEqual(resolveTheme(readPreference(throwing, "theme"), true), { choice: "system", attribute: null, shown: "mako-dark" });
});
