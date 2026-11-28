import { describe, expect, it } from "vitest";
import { GHOST_OPACITY, materialModeFor, shellIsInteractive, stepOpacity } from "@/components/vehicle-health/drill-down/fade";
import type { FocusState } from "@/components/vehicle-health/drill-down/focus-machine";

describe("stepOpacity", () => {
  it("VIEW-17 uses the design's ghost opacity", () => {
    expect(GHOST_OPACITY).toBe(0.12);
  });

  it("VIEW-17 moves toward a lower target without reaching it in one step", () => {
    const next = stepOpacity(1, GHOST_OPACITY, 1 / 60, false);
    expect(next).toBeLessThan(1);
    expect(next).toBeGreaterThan(GHOST_OPACITY);
  });

  it("VIEW-17 moves toward a higher target without reaching it in one step", () => {
    const next = stepOpacity(GHOST_OPACITY, 1, 1 / 60, false);
    expect(next).toBeGreaterThan(GHOST_OPACITY);
    expect(next).toBeLessThan(1);
  });

  it("VIEW-17 converges on the target and stops there", () => {
    let opacity = 1;
    let frames = 0;
    while (opacity !== GHOST_OPACITY && frames < 600) {
      opacity = stepOpacity(opacity, GHOST_OPACITY, 1 / 60, false);
      frames += 1;
    }
    expect(opacity).toBe(GHOST_OPACITY);
    expect(frames).toBeLessThan(120);
    expect(stepOpacity(opacity, GHOST_OPACITY, 1 / 60, false)).toBe(GHOST_OPACITY);
  });

  it("VIEW-17 reaches the same opacity after a quarter second at 24 and at 120 frames per second", () => {
    const after = (fps: number) => {
      let opacity = 1;
      for (let frame = 0; frame < fps / 4; frame += 1) opacity = stepOpacity(opacity, GHOST_OPACITY, 1 / fps, false);
      return opacity;
    };
    expect(after(24)).toBeCloseTo(after(120), 6);
  });

  it("VIEW-17 snaps to the target when it is within 0.01", () => {
    expect(stepOpacity(0.125, GHOST_OPACITY, 1 / 60, false)).toBe(GHOST_OPACITY);
    expect(stepOpacity(0.995, 1, 1 / 60, false)).toBe(1);
  });

  it("VIEW-18 snaps straight to the target under reduced motion", () => {
    expect(stepOpacity(1, GHOST_OPACITY, 1 / 60, true)).toBe(GHOST_OPACITY);
    expect(stepOpacity(GHOST_OPACITY, 1, 0, true)).toBe(1);
  });

  it("VIEW-17 keeps the current value when no time has passed or the time is not valid", () => {
    expect(stepOpacity(0.6, GHOST_OPACITY, 0, false)).toBe(0.6);
    expect(stepOpacity(0.6, GHOST_OPACITY, -1, false)).toBe(0.6);
    expect(stepOpacity(0.6, GHOST_OPACITY, Number.NaN, false)).toBe(0.6);
  });
});

describe("materialModeFor", () => {
  it("VIEW-22 is opaque and writes depth at full opacity", () => {
    expect(materialModeFor(1)).toEqual({ transparent: false, depthWrite: true });
  });

  it("VIEW-22 is transparent without depth writes below full opacity", () => {
    expect(materialModeFor(0.999)).toEqual({ transparent: true, depthWrite: false });
    expect(materialModeFor(GHOST_OPACITY)).toEqual({ transparent: true, depthWrite: false });
    expect(materialModeFor(0)).toEqual({ transparent: true, depthWrite: false });
  });
});

describe("shellIsInteractive", () => {
  const phases: readonly [FocusState, boolean][] = [
    [{ phase: "idle" }, true],
    [{ phase: "focusing", systemId: "engine-bay" }, false],
    [{ phase: "focused", systemId: "engine-bay" }, false],
    [{ phase: "exiting", systemId: "engine-bay" }, false],
  ];

  it.each(phases)("VIEW-22 %j is interactive: %s", (state, expected) => {
    expect(shellIsInteractive(state)).toBe(expected);
  });
});
