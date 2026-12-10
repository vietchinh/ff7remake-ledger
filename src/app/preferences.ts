// The reader's remembered choices: the colour theme and the spoiler scope.
// Pure apart from the storage it is handed; main.ts reads the radios, applies
// the theme to <html data-theme> and calls these.
import { SPOILER_SCOPES, type SpoilerScope } from "../core/spoiler-gate.ts";

/** The part of Storage the choices use. */
export type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

/** The localStorage key of each choice. */
export const PREFERENCE_KEYS = Object.freeze({ theme: "ff7remake-ledger:theme", spoilerScope: "ff7remake-ledger:spoilers" } as const);

export type Preference = keyof typeof PREFERENCE_KEYS;

/** The stored value, or null when there is none or storage is unavailable (private mode, blocked). */
export function readPreference(storage: PreferenceStorage | null, preference: Preference): string | null {
  try {
    return storage?.getItem(PREFERENCE_KEYS[preference]) ?? null;
  } catch {
    return null;
  }
}

/** Remembers a choice; false when storage refuses (the choice still applies for this visit). */
export function storePreference(storage: PreferenceStorage | null, preference: Preference, value: string): boolean {
  try {
    storage?.setItem(PREFERENCE_KEYS[preference], value);
    return storage !== null;
  } catch {
    return false;
  }
}

/** Anything unknown or missing (never chosen, an old or edited value) is "seen", the spoiler-safe default. */
export function parseSpoilerScope(value: string | null | undefined): SpoilerScope {
  return SPOILER_SCOPES.find((scope) => scope === value) ?? "seen";
}

/** The theme: System (the default: follow the operating system's light/dark setting), Light or Dark. */
export type ThemeChoice = "system" | "light" | "dark";

/** The daisyUI themes in app.css. */
export type ThemeName = "mako-light" | "mako-dark";

export interface ResolvedTheme {
  readonly choice: ThemeChoice;
  /**
   * The <html data-theme> value; null removes the attribute, so app.css picks
   * the theme from prefers-color-scheme (mako-dark has `prefersdark`).
   */
  readonly attribute: ThemeName | null;
  /** The theme on screen, given the system preference. */
  readonly shown: ThemeName;
}

const NAMED: Readonly<Record<Exclude<ThemeChoice, "system">, ThemeName>> = { light: "mako-light", dark: "mako-dark" };

/** Anything unknown or missing (never chosen, an old or edited value) is System. */
export function parseThemeChoice(value: string | null | undefined): ThemeChoice {
  return value === "light" || value === "dark" ? value : "system";
}

/** The <html data-theme> value for a choice; null (System) leaves it to the CSS. */
export function themeAttribute(choice: ThemeChoice): ThemeName | null {
  return choice === "system" ? null : NAMED[choice];
}

/** The stored choice plus the system preference -> what to set and what shows. */
export function resolveTheme(stored: string | null, prefersDark: boolean): ResolvedTheme {
  const choice = parseThemeChoice(stored);
  const attribute = themeAttribute(choice);
  return { choice, attribute, shown: attribute ?? (prefersDark ? "mako-dark" : "mako-light") };
}
