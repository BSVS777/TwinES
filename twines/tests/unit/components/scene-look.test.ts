import { describe, expect, it } from "vitest";
import { SCENE_LOOK, SCENE_TOKENS, type ResolvedTheme } from "@/components/brand/theme/scene-tokens";
import { GHOST_OPACITY, materialModeFor, shellIsInteractive } from "@/components/vehicle-health/drill-down/fade";
import { IDLE, shellOpacityTarget, type FocusState } from "@/components/vehicle-health/drill-down/focus-machine";

const THEMES: readonly ResolvedTheme[] = ["light", "dark"];
const FOCUSED: FocusState = { phase: "focused", systemId: "engine-bay" };

describe("SCENE_LOOK (the numbers of the scene that differ by theme)", () => {
  it("defines the same keys for both themes, and a finite positive number for each", () => {
    expect(Object.keys(SCENE_LOOK.dark).sort()).toEqual(Object.keys(SCENE_LOOK.light).sort());
    for (const theme of THEMES) for (const value of Object.values(SCENE_LOOK[theme])) expect(value).toBeGreaterThan(0);
  });

  it("VIEW-46 keeps the faded shell legible as context in both themes: visible, yet far from hiding the parts behind it", () => {
    for (const theme of THEMES) {
      expect(SCENE_LOOK[theme].ghostOpacity, theme).toBeGreaterThanOrEqual(0.1);
      expect(SCENE_LOOK[theme].ghostOpacity, theme).toBeLessThanOrEqual(0.35);
    }
  });

  it("VIEW-46 keeps the light ghost opacity it always had and makes the dark one stronger, because pale paint on a dark stage nearly vanishes", () => {
    expect(SCENE_LOOK.light.ghostOpacity).toBe(GHOST_OPACITY);
    expect(SCENE_LOOK.dark.ghostOpacity).toBeGreaterThan(SCENE_LOOK.light.ghostOpacity);
  });

  it("VIEW-46 does not hide the parts: the pale veil of the dark shell stays under the opacity where the parts behind it lose their color", () => {
    // A veil of opacity a over a part shows (1 - a) of the part: the dark ghost keeps at least 70 percent of it.
    expect(1 - SCENE_LOOK.dark.ghostOpacity).toBeGreaterThanOrEqual(0.7);
  });

  it("THEME-31 lights the dark scene less than the light one, so the paint is not washed out against the dark stage", () => {
    expect(SCENE_LOOK.dark.environmentIntensity).toBeLessThan(SCENE_LOOK.light.environmentIntensity);
    expect(SCENE_LOOK.dark.keyLightIntensity).toBeLessThanOrEqual(SCENE_LOOK.light.keyLightIntensity);
    expect(SCENE_LOOK.dark.environmentIntensity).toBeGreaterThanOrEqual(0.4);
  });

  it("keeps the light scene exactly as it was lit before the dark tuning", () => {
    expect(SCENE_LOOK.light.environmentIntensity).toBe(1);
    expect(SCENE_LOOK.light.keyLightIntensity).toBe(1.4);
  });

  it("is not part of the mirrored CSS tokens, which are colors only", () => {
    for (const theme of THEMES) for (const key of Object.keys(SCENE_LOOK[theme])) expect(key in SCENE_TOKENS[theme]).toBe(false);
  });
});

describe("the shell opacity target follows the theme", () => {
  it.each(THEMES)("VIEW-46 fades the shell to the ghost opacity of the %s theme while a system is focused", (theme) => {
    expect(shellOpacityTarget(FOCUSED, SCENE_LOOK[theme].ghostOpacity)).toBe(SCENE_LOOK[theme].ghostOpacity);
    expect(shellOpacityTarget({ phase: "focusing", systemId: "wheels" }, SCENE_LOOK[theme].ghostOpacity)).toBe(SCENE_LOOK[theme].ghostOpacity);
  });

  it.each(THEMES)("VIEW-24 brings the shell back to opaque in the overview and while leaving, in the %s theme", (theme) => {
    const ghost = SCENE_LOOK[theme].ghostOpacity;

    expect(shellOpacityTarget(IDLE, ghost)).toBe(1);
    expect(shellOpacityTarget({ phase: "exiting", systemId: "engine-bay" }, ghost)).toBe(1);
  });

  it("still defaults to the original ghost opacity when no theme value is given", () => {
    expect(shellOpacityTarget(FOCUSED)).toBe(GHOST_OPACITY);
  });

  it.each(THEMES)("VIEW-22 transparency sorting holds at the %s ghost opacity: it blends and writes no depth, so the parts behind it draw", (theme) => {
    expect(materialModeFor(SCENE_LOOK[theme].ghostOpacity)).toEqual({ transparent: true, depthWrite: false });
  });

  it.each(["focusing", "focused", "exiting"] as const)("VIEW-22 never lets the faded shell take a click while %s, in either theme", (phase) => {
    expect(shellIsInteractive({ phase, systemId: "engine-bay" })).toBe(false);
  });
});
