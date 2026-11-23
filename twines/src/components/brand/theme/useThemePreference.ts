import { useSyncExternalStore } from "react";
import type { ThemePreference } from "./scene-tokens";
import { readPreference, subscribePreference } from "./theme-store";

function getServerSnapshot(): ThemePreference {
  return "system";
}

/**
 * The user's choice (system, light or dark), following changes made in this tab or another one.
 * The server snapshot is "system", so React reconciles to the stored value after hydration
 * without a mismatch error.
 */
export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribePreference, readPreference, getServerSnapshot);
}
