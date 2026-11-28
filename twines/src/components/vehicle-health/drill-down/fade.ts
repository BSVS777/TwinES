import type { FocusState } from "./focus-machine";

/** How opaque the shell stays while a system is focused: enough to read as the car, not enough to hide the parts. */
export const GHOST_OPACITY = 0.12;

/** Exponential damping rate per second: the shell covers about 63% of the gap in 0.12 s and settles in about half a second. */
const FADE_RATE = 8;

/** Within this distance of the target the opacity snaps to it, so the fade ends instead of creeping forever. */
const SNAP_DISTANCE = 0.01;

/**
 * The next opacity of the shell, damped toward the target and independent of the frame rate. Under
 * reduced motion, or within a hundredth of the target, it lands on the target at once. A time that is
 * not a positive number leaves the opacity as it is.
 */
export function stepOpacity(current: number, target: number, dtSeconds: number, reducedMotion: boolean): number {
  if (reducedMotion || Math.abs(target - current) <= SNAP_DISTANCE) return target;
  if (!(dtSeconds > 0)) return current;
  return current + (target - current) * (1 - Math.exp(-FADE_RATE * dtSeconds));
}

/**
 * The blend mode that goes with an opacity. A material is flagged for recompilation only when this
 * flips, which happens exactly when the shell leaves or reaches full opacity.
 */
export function materialModeFor(opacity: number): { transparent: boolean; depthWrite: boolean } {
  return { transparent: opacity < 1, depthWrite: opacity >= 1 };
}

/** The shell takes pointer events only in the overview; in every other phase it is faded or fading and must not block parts. */
export function shellIsInteractive(state: FocusState): boolean {
  return state.phase === "idle";
}
