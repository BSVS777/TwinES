import type { Bounds } from "../assets/types";

/** Where the overview camera stands, so the whole vehicle stays inside the stage at any stage shape and any turn of the model. */

/** The camera lens, shared with the canvas so the framing maths and the real camera agree. */
export const VERTICAL_FOV = 40;

/** The overview looks at this point from this direction (a front three-quarter view from above). */
export const OVERVIEW_TARGET = [0, 0.9, 0] as const;
const OVERVIEW_DIRECTION = (() => {
  const [x, y, z] = [5, 1.9, 5];
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length] as const;
})();
/** How high the camera looks down on the vehicle, and the horizontal part of the direction it starts from. */
const ELEVATION_SIN = OVERVIEW_DIRECTION[1];
const ELEVATION_COS = Math.hypot(OVERVIEW_DIRECTION[0], OVERVIEW_DIRECTION[2]);

/**
 * The share of the stage, from its center to each edge, that the vehicle may use in the overview. The
 * rest is the margin that keeps the headlamps and the tail off the edge, whatever the model's turn.
 */
export const OVERVIEW_MARGIN = 0.92;

/**
 * The box the overview fits when no model has been measured: before it loads and for the primitive
 * model. It holds the largest of the eight shells (the Hilux, 5.34 m long) with the wheels on the ground,
 * so a camera placed for it never cuts a vehicle off.
 */
export const DEFAULT_SHELL_BOX: Bounds = { min: [-2.7, 0, -0.97], max: [2.7, 1.85, 0.97] };

export const MIN_DISTANCE = 4;
export const MAX_DISTANCE = 12;

/** The turns of the model the fit is checked at: the model rotates a full turn, so every angle must hold. */
const AZIMUTH_STEPS = 180;

/**
 * How far the camera must stand for every corner of `box` to land within `OVERVIEW_MARGIN` of the stage's
 * center on both axes, at every azimuth of the slow turn. A corner at the right of the view and nearer
 * than the target (the nose in a three-quarter view) needs the most room, which is why the vehicle is not
 * fitted by its width alone. The dolly limits bound the result.
 */
export function overviewDistance(aspect: number, box: Bounds = DEFAULT_SHELL_BOX): number {
  const tanVertical = Math.tan((VERTICAL_FOV * Math.PI) / 360);
  const tanHorizontal = tanVertical * aspect;
  const corners = [box.min[0], box.max[0]].flatMap((x) =>
    [box.min[1], box.max[1]].flatMap((y) => [box.min[2], box.max[2]].map((z) => [x - OVERVIEW_TARGET[0], y - OVERVIEW_TARGET[1], z - OVERVIEW_TARGET[2]] as const)),
  );
  let distance = 0;
  for (let step = 0; step < AZIMUTH_STEPS; step += 1) {
    const azimuth = (2 * Math.PI * step) / AZIMUTH_STEPS;
    const sin = Math.sin(azimuth);
    const cos = Math.cos(azimuth);
    for (const [x, y, z] of corners) {
      // The corner's coordinates along the camera's right, up and forward axes (forward looks at the target).
      const right = x * cos - z * sin;
      const toward = (x * sin + z * cos) * ELEVATION_COS + y * ELEVATION_SIN;
      const up = y * ELEVATION_COS - (x * sin + z * cos) * ELEVATION_SIN;
      // depth = distance - toward must keep |right| / depth and |up| / depth within the margin.
      distance = Math.max(distance, toward + Math.abs(right) / (OVERVIEW_MARGIN * tanHorizontal), toward + Math.abs(up) / (OVERVIEW_MARGIN * tanVertical));
    }
  }
  return Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, distance));
}

/** The camera position that looks at the vehicle from the overview direction at `distance`. */
export function overviewPosition(distance: number): [number, number, number] {
  return [
    OVERVIEW_TARGET[0] + OVERVIEW_DIRECTION[0] * distance,
    OVERVIEW_TARGET[1] + OVERVIEW_DIRECTION[1] * distance,
    OVERVIEW_TARGET[2] + OVERVIEW_DIRECTION[2] * distance,
  ];
}
