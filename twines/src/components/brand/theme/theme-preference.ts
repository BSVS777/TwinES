import type { ResolvedTheme, ThemePreference } from "./scene-tokens";

/** The `localStorage` key that holds a manual choice; "system" is stored as no key at all. */
export const THEME_STORAGE_KEY = "twines.theme";

/** The media query whose match means the operating system prefers a dark theme. */
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Reads a stored value. Only a manual choice is ever stored, so anything else (a missing key, an
 * unknown string, a non-string, even the word "system") means that the system option applies.
 */
export function parseStoredPreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

/**
 * The theme in effect: a manual choice wins, otherwise the operating system decides. `osDark` is
 * `null` when the browser exposes no color scheme preference, which resolves to light.
 */
export function resolveTheme(preference: ThemePreference, osDark: boolean | null): ResolvedTheme {
  if (preference !== "system") return preference;
  return osDark === true ? "dark" : "light";
}
