// The reader's spoiler scope (core/spoiler-gate.ts): "seen" by default,
// remembered like the theme. Pure apart from the storage it is handed;
// main.ts reads the radios and calls these.
import { SPOILER_SCOPES, type SpoilerScope } from "../core/spoiler-gate.ts";

/** The localStorage key of the scope. */
export const SPOILER_SCOPE_KEY = "ff7remake-ledger:spoilers";

/** Anything unknown or missing (never chosen, an old or edited value) is "seen", the spoiler-safe default. */
export function parseSpoilerScope(value: string | null | undefined): SpoilerScope {
  return SPOILER_SCOPES.find((scope) => scope === value) ?? "seen";
}

/** The part of Storage the scope uses. */
export type ScopeStorage = Pick<Storage, "getItem" | "setItem">;

/** The stored scope, or "seen" when there is none or storage is unavailable (private mode, blocked). */
export function readStoredScope(storage: ScopeStorage | null): SpoilerScope {
  try {
    return parseSpoilerScope(storage?.getItem(SPOILER_SCOPE_KEY));
  } catch {
    return "seen";
  }
}

/** Remembers the scope; false when storage refuses (the choice still applies for this visit). */
export function storeScope(storage: ScopeStorage | null, scope: SpoilerScope): boolean {
  try {
    storage?.setItem(SPOILER_SCOPE_KEY, scope);
    return storage !== null;
  } catch {
    return false;
  }
}
