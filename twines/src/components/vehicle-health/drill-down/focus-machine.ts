import type { PartId } from "@/domain/part-health/catalog";
import type { SystemId } from "../assets/types";
import { GHOST_OPACITY } from "./fade";

export type FocusState = { phase: "idle" } | { phase: "focusing" | "focused" | "exiting"; systemId: SystemId };

export type FocusEvent =
  | { type: "open"; systemId: SystemId }
  | { type: "close" }
  /** Tagged with the phase and system the camera move belonged to, so a move that was interrupted cannot finish the wrong phase. */
  | { type: "transition-end"; phase: "focusing" | "exiting"; systemId: SystemId }
  | { type: "reset" };

/** The overview. Initial state, and the only one that ever carries no system. */
export const IDLE: FocusState = { phase: "idle" };

/**
 * The drill-down phases: idle, focusing, focused and exiting. Every pair of state and event that is
 * not a transition returns the same object, so React skips the render and a repeated or late event
 * (a second click, Escape during the move, an interrupted camera promise) does nothing.
 */
export function focusReducer(state: FocusState, event: FocusEvent): FocusState {
  switch (event.type) {
    case "open":
      return state.phase === "idle" ? { phase: "focusing", systemId: event.systemId } : state;
    case "close":
      return state.phase === "focusing" || state.phase === "focused" ? { phase: "exiting", systemId: state.systemId } : state;
    case "transition-end": {
      if (state.phase === "idle" || state.phase !== event.phase || state.systemId !== event.systemId) return state;
      return state.phase === "focusing" ? { phase: "focused", systemId: state.systemId } : IDLE;
    }
    case "reset":
      return state.phase === "idle" ? state : IDLE;
  }
}

/** The system whose parts are being shown: set while focusing and focused, null in the overview and while leaving. */
export function activeSystemId(state: FocusState): SystemId | null {
  return state.phase === "focusing" || state.phase === "focused" ? state.systemId : null;
}

/** The system hotspots are offered in the overview and again as soon as the user starts to leave. */
export function showsSystemHotspots(state: FocusState): boolean {
  return state.phase === "idle" || state.phase === "exiting";
}

/**
 * The shell fades to the ghost opacity while a system is focused and comes back to opaque otherwise. The
 * ghost opacity is the theme's (see SCENE_LOOK); without one it is the original 0.12.
 */
export function shellOpacityTarget(state: FocusState, ghostOpacity: number = GHOST_OPACITY): number {
  return activeSystemId(state) === null ? 1 : ghostOpacity;
}

/** The model turns only in the overview, with nothing selected and motion allowed. */
export function autoRotateEnabled({
  state,
  selectedPartId,
  reducedMotion,
}: {
  state: FocusState;
  selectedPartId: PartId | null;
  reducedMotion: boolean;
}): boolean {
  return state.phase === "idle" && selectedPartId === null && !reducedMotion;
}
