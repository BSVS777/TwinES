/** What the user chose: follow the operating system, or force a theme. */
export type ThemePreference = "system" | "light" | "dark";

/** The theme actually in effect once "system" has been resolved. */
export type ResolvedTheme = "light" | "dark";

export type SceneTokens = {
  ground: string;
  shadow: string;
  ghostTint: string;
  outline: string;
  hotspotRing: string;
  /** Colors of the primitive fallback model. */
  body: string;
  cabin: string;
  wheel: string;
};

/**
 * The design tokens the 3D scene needs as hex values, because three.js materials cannot read CSS
 * variables. Each entry mirrors a `--scene-*` token in globals.css; a test resolves the CSS for
 * both themes and fails on any difference, on a mirror entry without a CSS token, and on a
 * `--scene-*` token without a mirror entry. Status colors are mirrored in status-colors.ts.
 */
export const SCENE_TOKENS: Record<ResolvedTheme, SceneTokens> = {
  light: {
    ground: "#e8ecf2",
    shadow: "#121926",
    ghostTint: "#aeb8c7",
    outline: "#2a56d1",
    hotspotRing: "#ffffff",
    body: "#aeb8c7",
    cabin: "#d3dae4",
    wheel: "#1c2536",
  },
  dark: {
    ground: "#1c2536",
    shadow: "#0a0f19",
    ghostTint: "#5a677b",
    outline: "#8aabff",
    hotspotRing: "#f5f7fa",
    body: "#5a677b",
    cabin: "#7d8a9e",
    wheel: "#0a0f19",
  },
};

/** The CSS token each mirrored entry reads from. */
export const SCENE_TOKEN_SOURCES: Record<keyof SceneTokens, `--scene-${string}`> = {
  ground: "--scene-ground",
  shadow: "--scene-shadow",
  ghostTint: "--scene-ghost-tint",
  outline: "--scene-outline",
  hotspotRing: "--scene-hotspot-ring",
  body: "--scene-body",
  cabin: "--scene-cabin",
  wheel: "--scene-wheel",
};
