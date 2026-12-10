// The colour theme the reader picked: System (the default: follow the
// operating system's light/dark setting), Light or Dark. Pure apart from the
// storage it is handed; main.ts applies the result to <html data-theme>.

/** The reader's choice, as stored and as the radios' values. */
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

/** The localStorage key of the choice. */
export const THEME_KEY = "ff7remake-ledger:theme";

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

/** The part of Storage the theme uses. */
export type ThemeStorage = Pick<Storage, "getItem" | "setItem">;

/** The stored choice, or null when there is none or storage is unavailable (private mode, blocked). */
export function readStoredTheme(storage: ThemeStorage | null): string | null {
  try {
    return storage?.getItem(THEME_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Remembers the choice; false when storage refuses (the choice still applies for this visit). */
export function storeTheme(storage: ThemeStorage | null, choice: ThemeChoice): boolean {
  try {
    storage?.setItem(THEME_KEY, choice);
    return storage !== null;
  } catch {
    return false;
  }
}
