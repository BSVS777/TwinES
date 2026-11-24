/** Where the overview camera stands, so the vehicle fills its share of the stage at any stage shape. */

/** The camera lens, shared with the canvas so the framing maths and the real camera agree. */
export const VERTICAL_FOV = 40;

/** The overview looks at this point from this direction (a front three-quarter view from above). */
export const OVERVIEW_TARGET = [0, 0.9, 0] as const;
const OVERVIEW_DIRECTION = (() => {
  const [x, y, z] = [5, 1.9, 5];
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length] as const;
})();

/** The longest side-on width of a car, and the share of the stage width it should fill in the overview. */
const CAR_WIDTH = 4.6;
export const OVERVIEW_FILL = 0.7;

export const MIN_DISTANCE = 4;
export const MAX_DISTANCE = 12;

/**
 * How far the camera stands so the car fills `OVERVIEW_FILL` of the stage width. A narrower stage needs a
 * larger distance, so the car is never cut off; the dolly limits bound the result.
 */
export function overviewDistance(aspect: number): number {
  const visibleWidthPerMetre = 2 * Math.tan((VERTICAL_FOV * Math.PI) / 360) * aspect;
  const distance = CAR_WIDTH / (OVERVIEW_FILL * visibleWidthPerMetre);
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
