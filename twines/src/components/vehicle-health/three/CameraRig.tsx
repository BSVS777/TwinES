"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import { Box3, Vector3 } from "three";
import type { Bounds, SystemId } from "../assets/types";
import { IDLE, type FocusState } from "../drill-down/focus-machine";
import { focusView, turnTo } from "./focus-view";
import { MAX_DISTANCE, MIN_DISTANCE, OVERVIEW_TARGET, overviewDistance, overviewPosition } from "./overview-framing";

/** A full turn in 75 seconds, the speed the orbit controls had (`autoRotateSpeed` 0.8). */
export const AUTO_ROTATE_RAD_PER_SEC = (2 * Math.PI) / 75;

/** A stalled frame (a background tab, a long task) must not make the model jump when it resumes. */
const MAX_FRAME_SECONDS = 0.1;

/** Close enough to look at a bolt: the overview limit would stop the camera well short of a small system. */
const FOCUSED_MIN_DISTANCE = 0.5;

const { ACTION } = CameraControlsImpl;

/** Rotate with the left button, dolly with the wheel; nothing is bound to truck or pan. */
const MOUSE_BUTTONS = { left: ACTION.ROTATE, middle: ACTION.DOLLY, right: ACTION.NONE, wheel: ACTION.DOLLY };
const TOUCHES = { one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY, three: ACTION.NONE };

const NO_OP = () => undefined;

interface CameraRigProps {
  /** Turn the model slowly: in the overview, nothing is selected and the user does not prefer reduced motion. */
  autoRotate: boolean;
  /** Where the drill-down is. Entering a system flies to `focusBox`, leaving flies back to the overview. */
  focus?: FocusState;
  /** The box that frames the system being entered. */
  focusBox?: Bounds | null;
  /** The box of the whole vehicle, which the overview keeps inside the stage; the default box until a model is measured. */
  frameBox?: Bounds | null;
  /** Moves complete in one step, and one in flight is finished at once when this turns on. */
  reducedMotion?: boolean;
  /** Called when the camera comes to rest after entering or leaving, tagged so a late call from an interrupted move is harmless. */
  onTransitionEnd?: (phase: "focusing" | "exiting", systemId: SystemId) => void;
}

/** Faces the system from the side it sits on, then fits its box in view. Resolves when the camera is at rest. */
function flyTo(controls: CameraControlsImpl, box: Bounds, enableTransition: boolean): Promise<unknown> {
  const { azimuth, polar } = focusView(box);
  void controls.rotateTo(turnTo(controls.azimuthAngle, azimuth), polar, enableTransition);
  return controls.fitToBox(new Box3(new Vector3(...box.min), new Vector3(...box.max)), enableTransition);
}

/**
 * The camera: drei `CameraControls` with the limits the orbit controls had. The library has no
 * auto-rotate, so the azimuth is advanced every frame by the elapsed time, and never while the user
 * is dragging, so the model does not fight the pointer. It also flies into a system and back out.
 */
export function CameraRig({ autoRotate, focus = IDLE, focusBox = null, frameBox = null, reducedMotion = false, onTransitionEnd = NO_OP }: CameraRigProps) {
  const controls = useRef<CameraControlsImpl>(null);
  const dragging = useRef(false);
  const placed = useRef(false);
  const touched = useRef(false);
  const distance = useThree((state) => overviewDistance(state.size.width / state.size.height, frameBox ?? undefined));
  const phase = focus.phase;
  const systemId = focus.phase === "idle" ? null : focus.systemId;

  // The latest callback and phase, read from the effects below without making them run again.
  const reportRef = useRef(onTransitionEnd);
  const idleRef = useRef(phase === "idle");
  useEffect(() => {
    reportRef.current = onTransitionEnd;
    idleRef.current = phase === "idle";
  });

  // The first run places the camera. A later run (the stage was resized) only changes the distance, so the
  // azimuth the auto-rotation has reached is kept, and never once the user has taken the camera or while a
  // system is open, which has its own distance.
  useEffect(() => {
    if (!placed.current) {
      const [x, y, z] = overviewPosition(distance);
      const [tx, ty, tz] = OVERVIEW_TARGET;
      controls.current?.setLookAt(x, y, z, tx, ty, tz, false);
      placed.current = true;
    } else if (!touched.current && idleRef.current) {
      controls.current?.dollyTo(distance, false);
    }
  }, [distance]);

  // Entering and leaving. Each run owns one move: when the phase, the system or the motion preference
  // changes, the cleanup disowns the move in flight (its arrival is ignored) and the new run issues the
  // same target again, with no transition under reduced motion.
  useEffect(() => {
    const camera = controls.current;
    if (!camera || systemId === null || (phase !== "focusing" && phase !== "exiting")) return;
    let owned = true;
    let move: Promise<unknown>;
    if (phase === "focusing") {
      move = focusBox ? flyTo(camera, focusBox, !reducedMotion) : Promise.resolve();
    } else {
      const [x, y, z] = overviewPosition(distance);
      const [tx, ty, tz] = OVERVIEW_TARGET;
      move = camera.setLookAt(x, y, z, tx, ty, tz, !reducedMotion);
    }
    void Promise.resolve(move).then(() => {
      if (owned) reportRef.current(phase, systemId);
    });
    return () => {
      owned = false;
    };
  }, [phase, systemId, focusBox, reducedMotion, distance]);

  useFrame((_, delta) => {
    if (!autoRotate || dragging.current) return;
    controls.current?.rotate(AUTO_ROTATE_RAD_PER_SEC * Math.min(delta, MAX_FRAME_SECONDS), 0, false);
  });

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={phase === "idle" ? MIN_DISTANCE : FOCUSED_MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      maxPolarAngle={Math.PI / 2 - 0.05}
      smoothTime={0.35}
      mouseButtons={MOUSE_BUTTONS}
      touches={TOUCHES}
      onControlStart={() => {
        touched.current = true;
        dragging.current = true;
      }}
      onControlEnd={() => {
        dragging.current = false;
      }}
    />
  );
}
