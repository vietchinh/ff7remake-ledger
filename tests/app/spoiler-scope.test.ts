// The spoiler scope setting: "seen" unless the reader chose otherwise, and
// remembered like the theme, surviving blocked storage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSpoilerScope, readStoredScope, SPOILER_SCOPE_KEY, storeScope, type ScopeStorage } from "../../src/app/spoiler-scope.ts";

const memoryStorage = (): ScopeStorage & { readonly items: Map<string, string> } => {
  const items = new Map<string, string>();
  return { items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => { items.set(key, value); } };
};
const blocked: ScopeStorage = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("blocked"); },
};

test("anything unknown or missing is the spoiler-safe default", () => {
  assert.deepEqual(["seen", "missed", "all"].map((value) => parseSpoilerScope(value)), ["seen", "missed", "all"]);
  assert.deepEqual([null, undefined, "", "everything", "ALL", "true"].map((value) => parseSpoilerScope(value)), Array.from({ length: 6 }, () => "seen"));
});

test("the choice is stored under its own key and read back", () => {
  const storage = memoryStorage();
  assert.equal(readStoredScope(storage), "seen");
  assert.equal(storeScope(storage, "missed"), true);
  assert.equal(storage.items.get(SPOILER_SCOPE_KEY), "missed");
  assert.equal(readStoredScope(storage), "missed");
});

test("blocked or missing storage: the default, and the choice lasts this visit only", () => {
  assert.equal(readStoredScope(blocked), "seen");
  assert.equal(storeScope(blocked, "all"), false);
  assert.equal(readStoredScope(null), "seen");
  assert.equal(storeScope(null, "all"), false);
});
