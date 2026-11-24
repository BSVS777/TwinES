"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import { MAX_DISTANCE, MIN_DISTANCE, OVERVIEW_TARGET, overviewDistance, overviewPosition } from "./overview-framing";

/** A full turn in 75 seconds, the speed the orbit controls had (`autoRotateSpeed` 0.8). */
export const AUTO_ROTATE_RAD_PER_SEC = (2 * Math.PI) / 75;

/** A stalled frame (a background tab, a long task) must not make the model jump when it resumes. */
const MAX_FRAME_SECONDS = 0.1;

const { ACTION } = CameraControlsImpl;

/** Rotate with the left button, dolly with the wheel; nothing is bound to truck or pan. */
const MOUSE_BUTTONS = { left: ACTION.ROTATE, middle: ACTION.DOLLY, right: ACTION.NONE, wheel: ACTION.DOLLY };
const TOUCHES = { one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY, three: ACTION.NONE };

interface CameraRigProps {
  /** Turn the model slowly: nothing is selected and the user does not prefer reduced motion. */
  autoRotate: boolean;
}

/**
 * The camera: drei `CameraControls` with the limits the orbit controls had. The library has no
 * auto-rotate, so the azimuth is advanced every frame by the elapsed time, and never while the user
 * is dragging, so the model does not fight the pointer.
 */
export function CameraRig({ autoRotate }: CameraRigProps) {
  const controls = useRef<CameraControlsImpl>(null);
  const dragging = useRef(false);
  const placed = useRef(false);
  const touched = useRef(false);
  const distance = useThree((state) => overviewDistance(state.size.width / state.size.height));

  // The first run places the camera. A later run (the stage was resized) only changes the distance, so the
  // azimuth the auto-rotation has reached is kept, and never once the user has taken the camera.
  useEffect(() => {
    if (!placed.current) {
      const [x, y, z] = overviewPosition(distance);
      const [tx, ty, tz] = OVERVIEW_TARGET;
      controls.current?.setLookAt(x, y, z, tx, ty, tz, false);
      placed.current = true;
    } else if (!touched.current) {
      controls.current?.dollyTo(distance, false);
    }
  }, [distance]);

  useFrame((_, delta) => {
    if (!autoRotate || dragging.current) return;
    controls.current?.rotate(AUTO_ROTATE_RAD_PER_SEC * Math.min(delta, MAX_FRAME_SECONDS), 0, false);
  });

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={MIN_DISTANCE}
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
