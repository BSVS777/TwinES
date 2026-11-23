"use client";

import { useEffect } from "react";
import { applyTheme, subscribeOsScheme, subscribePreference } from "./theme/theme-store";

/**
 * Keeps the theme attributes on <html> current after hydration. The boot script sets them before
 * the first paint; this re-applies them when the OS scheme changes (a no-op unless the preference
 * is system, because a manual choice resolves the same either way), when another tab stores a
 * choice, and when the toggle in this tab changes it. Renders nothing.
 */
export function ThemeSync() {
  useEffect(() => {
    applyTheme();
    const stopOs = subscribeOsScheme(applyTheme);
    const stopPreference = subscribePreference(applyTheme);
    return () => {
      stopOs();
      stopPreference();
    };
  }, []);
  return null;
}
