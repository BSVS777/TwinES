import { useSyncExternalStore } from "react";
import type { ResolvedTheme } from "./scene-tokens";
import { subscribeRootTheme } from "./theme-store";

function getSnapshot(): ResolvedTheme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function getServerSnapshot(): ResolvedTheme {
  return "light";
}

/**
 * The theme in effect, read from `data-theme` on <html> (set by the boot script and ThemeSync), so
 * the 3D scene follows exactly what the CSS follows. Light on the server and for unknown values.
 */
export function useResolvedTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribeRootTheme, getSnapshot, getServerSnapshot);
}
