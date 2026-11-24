"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CameraControls, CameraControlsImpl } from "@react-three/drei";

/** A full turn in 75 seconds, the speed the orbit controls had (`autoRotateSpeed` 0.8). */
export const AUTO_ROTATE_RAD_PER_SEC = (2 * Math.PI) / 75;

/** The overview pose: the camera position, then the point it looks at. */
const OVERVIEW = { position: [5, 2.8, 5], target: [0, 0.9, 0] } as const;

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

  useEffect(() => {
    const [x, y, z] = OVERVIEW.position;
    const [tx, ty, tz] = OVERVIEW.target;
    controls.current?.setLookAt(x, y, z, tx, ty, tz, false);
  }, []);

  useFrame((_, delta) => {
    if (!autoRotate || dragging.current) return;
    controls.current?.rotate(AUTO_ROTATE_RAD_PER_SEC * Math.min(delta, MAX_FRAME_SECONDS), 0, false);
  });

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={4}
      maxDistance={12}
      maxPolarAngle={Math.PI / 2 - 0.05}
      smoothTime={0.35}
      mouseButtons={MOUSE_BUTTONS}
      touches={TOUCHES}
      onControlStart={() => {
        dragging.current = true;
      }}
      onControlEnd={() => {
        dragging.current = false;
      }}
    />
  );
}
