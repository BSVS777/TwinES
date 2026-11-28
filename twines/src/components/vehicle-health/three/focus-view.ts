import type { Bounds } from "../assets/types";

/** A system whose box sits farther than this from the car's centerline is on a side, and is looked at from outside. */
const SIDE_OFFSET = 0.4;

export interface FocusView {
  /** Where the camera stands around the car, in three.js spherical terms: 0 is the +Z side, a quarter turn is the front. */
  azimuth: number;
  /** Angle from straight up: 0 looks down from above, a quarter turn looks level. */
  polar: number;
}

/**
 * The side to look at a system from. A system on one side of the car (a wheel) is faced from outside,
 * level, so the shell it sits behind is only a ghost between the camera and the parts. A system on
 * the centerline (the engine bay) is seen from above, the nose or the tail toward the viewer, which
 * lays its parts out as a plan.
 */
export function focusView({ min, max }: Bounds): FocusView {
  const centerX = (min[0] + max[0]) / 2;
  const centerZ = (min[2] + max[2]) / 2;
  if (Math.abs(centerZ) > SIDE_OFFSET) return { azimuth: centerZ > 0 ? 0 : Math.PI, polar: Math.PI / 2 };
  return { azimuth: centerX >= 0 ? Math.PI / 2 : -Math.PI / 2, polar: 0 };
}

/**
 * The angle equal to `target` (a full turn apart at most) that lies nearest to `current`. The camera's
 * azimuth is not wrapped, so after the auto-rotation has turned the model, aiming at the plain target
 * would spin it the long way round.
 */
export function turnTo(current: number, target: number): number {
  const fullTurn = 2 * Math.PI;
  return target + Math.round((current - target) / fullTurn) * fullTurn;
}
