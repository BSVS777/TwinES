import { describe, expect, it } from "vitest";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { buildSceneLayout } from "@/components/vehicle-health/assets/scene-layout";
import type { Bounds } from "@/components/vehicle-health/assets/types";
import { focusView, turnTo } from "@/components/vehicle-health/three/focus-view";

const box = (cx: number, cy: number, cz: number): Bounds => ({ min: [cx - 0.3, cy - 0.3, cz - 0.3], max: [cx + 0.3, cy + 0.3, cz + 0.3] });

describe("focusView", () => {
  it("VIEW-20 looks at a system that sits on the +Z side straight from +Z, level", () => {
    expect(focusView(box(1.385, 0.32, 0.765))).toEqual({ azimuth: 0, polar: Math.PI / 2 });
  });

  it("VIEW-20 looks at a system that sits on the -Z side straight from -Z, level", () => {
    expect(focusView(box(-1.315, 0.32, -0.765))).toEqual({ azimuth: Math.PI, polar: Math.PI / 2 });
  });

  it("VIEW-20 looks down at a system on the centerline, with the nose toward the viewer when it is in the front", () => {
    expect(focusView(box(1.4, 0.5, 0))).toEqual({ azimuth: Math.PI / 2, polar: 0 });
  });

  it("VIEW-20 looks down at a system on the centerline, with the tail toward the viewer when it is in the rear", () => {
    expect(focusView(box(-1.2, 0.5, 0.1))).toEqual({ azimuth: -Math.PI / 2, polar: 0 });
  });

  it("VIEW-20 frames the production engine bay from above and the production wheels from the side they are on", () => {
    const layout = buildSceneLayout(MANIFEST, MANIFEST.shells[0]!);
    const view = (id: string) => focusView(layout.systems.find((system) => system.id === id)!.focusBox);

    expect(view("engine-bay").polar).toBe(0);
    expect(view("wheels")).toEqual({ azimuth: 0, polar: Math.PI / 2 });
  });
});

describe("turnTo", () => {
  it("VIEW-20 keeps an angle that is already the target", () => {
    expect(turnTo(0.4, 0.4)).toBeCloseTo(0.4, 12);
  });

  it("VIEW-20 turns the short way round when the camera has gone round more than once", () => {
    expect(turnTo(5.8, 0)).toBeCloseTo(2 * Math.PI, 12);
    expect(turnTo(-5.8, 0)).toBeCloseTo(-2 * Math.PI, 12);
    expect(turnTo(7, Math.PI / 2)).toBeCloseTo(2 * Math.PI + Math.PI / 2, 12);
  });

  it("VIEW-20 never turns more than half a circle", () => {
    for (const current of [-9, -3.3, -0.1, 0, 1.5, 3.1, 6.6, 12]) {
      for (const target of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        expect(Math.abs(turnTo(current, target) - current)).toBeLessThanOrEqual(Math.PI + 1e-9);
      }
    }
  });

  it("VIEW-20 lands on an angle equal to the target modulo a full turn", () => {
    const result = turnTo(10, Math.PI);
    expect(Math.cos(result)).toBeCloseTo(-1, 10);
    expect(Math.sin(result)).toBeCloseTo(0, 10);
  });
});
