import { getBounds } from "@gltf-transform/functions";
import { beforeAll, describe, expect, it } from "vitest";
import { loadContractInput } from "../../../scripts/assets/contract";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import type { Bounds } from "@/components/vehicle-health/assets/types";
import {
  DEFAULT_SHELL_BOX,
  MAX_DISTANCE,
  MIN_DISTANCE,
  OVERVIEW_MARGIN,
  OVERVIEW_TARGET,
  VERTICAL_FOV,
  overviewDistance,
} from "@/components/vehicle-health/three/overview-framing";

/**
 * The overview camera must keep the whole shell inside the stage. The projection below is written out
 * here, independently of the module under test: a pinhole camera that looks at OVERVIEW_TARGET from the
 * overview elevation, at any azimuth (the model turns), with the lens the canvas uses.
 */
const ELEVATION = Math.atan2(1.9, Math.hypot(5, 5));
const TAN_HALF_FOV = Math.tan((VERTICAL_FOV * Math.PI) / 360);

type Vec3 = readonly [number, number, number];

/** Where a point lands on the stage, in normalized device coordinates (-1 to 1 on both axes), for a camera `distance` away at `azimuthDeg`. */
function project(point: Vec3, distance: number, azimuthDeg: number, aspect: number): { x: number; y: number } {
  const azimuth = (azimuthDeg * Math.PI) / 180;
  const toCamera = [Math.cos(ELEVATION) * Math.sin(azimuth), Math.sin(ELEVATION), Math.cos(ELEVATION) * Math.cos(azimuth)];
  const forward = toCamera.map((c) => -c);
  const right = [-forward[2], 0, forward[0]].map((c) => c / Math.hypot(forward[0], forward[2]));
  const up = [right[1] * forward[2] - right[2] * forward[1], right[2] * forward[0] - right[0] * forward[2], right[0] * forward[1] - right[1] * forward[0]];
  const relative = point.map((c, axis) => c - OVERVIEW_TARGET[axis]);
  const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const depth = distance + dot(forward, relative);
  return { x: dot(right, relative) / (depth * TAN_HALF_FOV * aspect), y: dot(up, relative) / (depth * TAN_HALF_FOV) };
}

const corners = ({ min, max }: Bounds): Vec3[] =>
  [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((y) => [min[2], max[2]].map((z): Vec3 => [x, y, z])));

/** The largest NDC coordinate any corner of the box reaches over a whole turn of the model. */
function worstReach(box: Bounds, distance: number, aspect: number): number {
  let worst = 0;
  for (let azimuth = 0; azimuth < 360; azimuth += 1) {
    for (const corner of corners(box)) {
      const { x, y } = project(corner, distance, azimuth, aspect);
      worst = Math.max(worst, Math.abs(x), Math.abs(y));
    }
  }
  return worst;
}

/** The stage of a desktop window (the viewer is at most 40rem wide at 16:10) and of a laptop at the default viewport. */
const STAGES = [
  ["the desktop stage", 640 / 400],
  ["the stage the PR 15 screenshots used", 476 / 298],
  ["a narrower tablet stage", 1.25],
] as const;

describe("overview framing of the real shells", () => {
  const boxes = new Map<string, Bounds>();

  beforeAll(async () => {
    const input = await loadContractInput(".");
    for (const shell of MANIFEST.shells) {
      const document = input.glbs.get(`${shell.id}.glb`)?.document;
      if (!document) throw new Error(`${shell.id}.glb is not readable`);
      const { min, max } = getBounds(document.getRoot().listScenes()[0]);
      // the wheels (assemblies placed on the shell) reach the ground, so the framed box starts at y = 0
      boxes.set(shell.id, { min: [min[0], Math.min(min[1], 0), min[2]], max: [max[0], max[1], max[2]] });
    }
  });

  it("measures all eight shells", () => {
    expect([...boxes.keys()].sort()).toEqual(MANIFEST.shells.map((shell) => shell.id).sort());
    expect(boxes.size).toBe(8);
  });

  it.each(STAGES)("VIEW-45 keeps the whole pickup-hilux, the largest shell, inside %s with a margin at every angle", (_name, aspect) => {
    const box = boxes.get("pickup-hilux") as Bounds;
    const distance = overviewDistance(aspect, box);

    expect(distance).toBeLessThan(MAX_DISTANCE);
    expect(worstReach(box, distance, aspect)).toBeLessThanOrEqual(OVERVIEW_MARGIN + 0.005);
    expect(OVERVIEW_MARGIN).toBeLessThanOrEqual(0.95);
  });

  it.each(STAGES)("VIEW-45 keeps every one of the eight shells inside %s with a margin at every angle", (_name, aspect) => {
    for (const shell of MANIFEST.shells) {
      const box = boxes.get(shell.id) as Bounds;
      const distance = overviewDistance(aspect, box);

      expect(worstReach(box, distance, aspect), shell.id).toBeLessThanOrEqual(OVERVIEW_MARGIN + 0.005);
    }
  });

  it("VIEW-45 stands a smaller car closer than a larger one, so each fills its share of the stage", () => {
    const fit = overviewDistance(1.6, boxes.get("hatchback-fit") as Bounds);
    const hilux = overviewDistance(1.6, boxes.get("pickup-hilux") as Bounds);

    expect(fit).toBeLessThan(hilux);
    expect(fit).toBeGreaterThanOrEqual(MIN_DISTANCE);
  });

  it("VIEW-45 does not leave the car small: the largest shell still reaches most of the stage at its widest turn", () => {
    const box = boxes.get("pickup-hilux") as Bounds;
    const distance = overviewDistance(1.6, box);

    expect(worstReach(box, distance, 1.6)).toBeGreaterThan(OVERVIEW_MARGIN - 0.02);
  });

  it("VIEW-45 the default box, used before a model is measured and for the primitive model, holds every shell", () => {
    for (const shell of MANIFEST.shells) {
      const box = boxes.get(shell.id) as Bounds;
      for (let axis = 0; axis < 3; axis += 1) {
        expect(DEFAULT_SHELL_BOX.min[axis], `${shell.id} min ${axis}`).toBeLessThanOrEqual(box.min[axis] + 1e-6);
        expect(DEFAULT_SHELL_BOX.max[axis], `${shell.id} max ${axis}`).toBeGreaterThanOrEqual(box.max[axis] - 1e-6);
      }
    }
  });
});

describe("overviewDistance", () => {
  it("uses the default box when none is given, and stands further back for a narrower stage", () => {
    expect(overviewDistance(1.6)).toBe(overviewDistance(1.6, DEFAULT_SHELL_BOX));
    expect(overviewDistance(1.2)).toBeGreaterThan(overviewDistance(1.6));
  });

  it("stands further back for a larger box", () => {
    const big: Bounds = { min: [-4, 0, -1], max: [4, 2, 1] };

    expect(overviewDistance(1.6, big)).toBeGreaterThan(overviewDistance(1.6, DEFAULT_SHELL_BOX));
  });

  it("stays within the dolly limits however wide or narrow the stage is", () => {
    // a very wide stage is limited by its height now, so only a small box reaches the near limit
    expect(overviewDistance(10, { min: [-0.1, 0.8, -0.1], max: [0.1, 1, 0.1] })).toBe(MIN_DISTANCE);
    expect(overviewDistance(0.1)).toBe(MAX_DISTANCE);
  });
});
