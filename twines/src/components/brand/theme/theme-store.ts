import type { ResolvedTheme, ThemePreference } from "./scene-tokens";
import { DARK_QUERY, parseStoredPreference, resolveTheme, THEME_STORAGE_KEY } from "./theme-preference";

/** Dispatched on `window` after the toggle changes the preference, so this tab reacts at once. */
export const THEME_CHANGE_EVENT = "twines:theme-change";

/**
 * Browser-only. The last preference read from or written to storage in this page view. It is the
 * fallback when storage becomes unreadable, so the toggle and the page still agree (THEME-18).
 */
let remembered: ThemePreference = "system";

/** The stored preference; "system" when nothing valid is stored or storage cannot be read. */
export function readPreference(): ThemePreference {
  try {
    remembered = parseStoredPreference(window.localStorage.getItem(THEME_STORAGE_KEY));
    return remembered;
  } catch {
    return remembered;
  }
}

/** Whether the OS prefers dark; `null` when the browser exposes no color scheme preference. */
export function readOsDark(): boolean | null {
  if (typeof window.matchMedia !== "function") return null;
  try {
    return window.matchMedia(DARK_QUERY).matches;
  } catch {
    return null;
  }
}

/** The theme in effect right now. */
export function readResolvedTheme(): ResolvedTheme {
  return resolveTheme(readPreference(), readOsDark());
}

/** Writes the attributes that the CSS and the 3D scene read, as the boot script does. */
export function applyTheme(): void {
  const root = document.documentElement;
  const theme = readResolvedTheme();
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-theme-preference", readPreference());
  root.style.colorScheme = theme;
}

/**
 * Stores a manual choice ("system" removes the key), applies it and tells this tab. A blocked
 * storage is not an error: the choice then lives for the current page view only.
 */
export function writePreference(preference: ThemePreference): void {
  remembered = preference;
  try {
    if (preference === "system") window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Blocked storage: the remembered value above keeps the current view consistent.
  }
  applyTheme();
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

/** Calls `onChange` when the preference changes in another tab or through `writePreference`. */
export function subscribePreference(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

/** Calls `onChange` when the OS color scheme changes; a no-op where matchMedia is missing. */
export function subscribeOsScheme(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => {};
  const list = window.matchMedia(DARK_QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

/** Calls `onChange` when the root element's `data-theme` changes. */
export function subscribeRootTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
