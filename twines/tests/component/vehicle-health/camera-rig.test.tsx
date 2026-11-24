import { forwardRef, useImperativeHandle, type Ref } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUTO_ROTATE_RAD_PER_SEC, CameraRig } from "@/components/vehicle-health/three/CameraRig";
import {
  OVERVIEW_FILL,
  VERTICAL_FOV,
  overviewDistance,
  overviewPosition,
} from "@/components/vehicle-health/three/overview-framing";

// drei's CameraControls is replaced by a recorder: its props are written to data attributes, the
// callbacks it receives are kept, and its imperative methods are spies. useFrame keeps the latest
// callback, so a case can run a frame by hand.
const rig = vi.hoisted(() => ({
  setLookAt: vi.fn(),
  dollyTo: vi.fn(),
  rotate: vi.fn(),
  size: { width: 800, height: 500 },
  props: {} as Record<string, unknown>,
  frame: null as ((state: unknown, delta: number) => void) | null,
}));

vi.mock("@react-three/fiber", () => ({
  useThree: (select: (state: unknown) => unknown) => select({ size: rig.size }),
  useFrame: (callback: (state: unknown, delta: number) => void) => {
    rig.frame = callback;
  },
}));

vi.mock("@react-three/drei", () => ({
  CameraControlsImpl: { ACTION: { NONE: 0, ROTATE: 1, DOLLY: 16, TOUCH_ROTATE: 64, TOUCH_DOLLY: 1024 } },
  CameraControls: forwardRef(function CameraControlsDouble(props: Record<string, unknown>, ref: Ref<unknown>) {
    rig.props = props;
    useImperativeHandle(ref, () => ({ setLookAt: rig.setLookAt, dollyTo: rig.dollyTo, rotate: rig.rotate }));
    return <div data-testid="camera-controls" />;
  }),
}));

const frame = (delta: number) => act(() => rig.frame?.({}, delta));
const callback = (name: string) => rig.props[name] as () => void;

beforeEach(() => {
  rig.setLookAt.mockReset();
  rig.dollyTo.mockReset();
  rig.rotate.mockReset();
  rig.size = { width: 800, height: 500 };
  rig.props = {};
  rig.frame = null;
});

afterEach(cleanup);

describe("CameraRig", () => {
  it("is the default camera control with the same limits the orbit controls had", () => {
    render(<CameraRig autoRotate />);

    expect(screen.getByTestId("camera-controls")).toBeInTheDocument();
    expect(rig.props).toMatchObject({ makeDefault: true, minDistance: 4, maxDistance: 12, smoothTime: 0.35 });
    expect(rig.props.maxPolarAngle).toBeCloseTo(Math.PI / 2 - 0.05, 10);
  });

  it("looks at the vehicle from the overview pose once, without a transition", () => {
    const { rerender } = render(<CameraRig autoRotate />);
    rerender(<CameraRig autoRotate={false} />);

    const [x, y, z] = overviewPosition(overviewDistance(800 / 500));
    expect(rig.setLookAt).toHaveBeenCalledExactlyOnceWith(x, y, z, 0, 0.9, 0, false);
  });

  it("keeps the overview direction the vehicle has always been seen from", () => {
    const [x, y, z] = overviewPosition(Math.hypot(5, 1.9, 5));

    expect(x).toBeCloseTo(5, 10);
    expect(y).toBeCloseTo(2.8, 10);
    expect(z).toBeCloseTo(5, 10);
  });

  it("frames the vehicle to fill about 70 percent of a desktop stage and keeps it inside a narrow one", () => {
    const widthShare = (aspect: number) => {
      const visible = 2 * overviewDistance(aspect) * Math.tan((VERTICAL_FOV * Math.PI) / 360) * aspect;
      return 4.6 / visible;
    };

    expect(OVERVIEW_FILL).toBeGreaterThanOrEqual(0.65);
    expect(OVERVIEW_FILL).toBeLessThanOrEqual(0.75);
    expect(widthShare(1.6)).toBeCloseTo(OVERVIEW_FILL, 2);
    expect(widthShare(1.25)).toBeLessThanOrEqual(OVERVIEW_FILL + 0.001);
    // the narrowest stage the page can produce (a 320 px phone, 18rem tall) still holds the whole car
    expect(widthShare(320 / 288)).toBeLessThan(1);
  });

  it("stays within the dolly limits however wide or narrow the stage is", () => {
    expect(overviewDistance(10)).toBe(4);
    expect(overviewDistance(0.1)).toBe(12);
  });

  it("refits the distance, not the direction, when the stage is resized before the user touches the camera", () => {
    const { rerender } = render(<CameraRig autoRotate />);
    rig.setLookAt.mockClear();

    rig.size = { width: 400, height: 320 };
    rerender(<CameraRig autoRotate />);

    expect(rig.setLookAt).not.toHaveBeenCalled();
    expect(rig.dollyTo).toHaveBeenCalledExactlyOnceWith(overviewDistance(400 / 320), false);
  });

  it("leaves the camera alone on resize once the user has moved it", () => {
    const { rerender } = render(<CameraRig autoRotate />);

    act(() => callback("onControlStart")());
    act(() => callback("onControlEnd")());
    rig.size = { width: 400, height: 320 };
    rerender(<CameraRig autoRotate />);

    expect(rig.dollyTo).not.toHaveBeenCalled();
  });

  it("keeps panning off: no button or touch is bound to truck or pan", () => {
    render(<CameraRig autoRotate />);

    expect(rig.props.mouseButtons).toEqual({ left: 1, middle: 16, right: 0, wheel: 16 });
    expect(rig.props.touches).toEqual({ one: 64, two: 1024, three: 0 });
  });

  it("turns a full circle in 75 seconds", () => {
    expect(AUTO_ROTATE_RAD_PER_SEC).toBeCloseTo((2 * Math.PI) / 75, 12);
  });

  it("VIEW-04 rotates the azimuth by the elapsed time while auto-rotation is on", () => {
    render(<CameraRig autoRotate />);

    frame(0.016);

    expect(rig.rotate).toHaveBeenCalledExactlyOnceWith(AUTO_ROTATE_RAD_PER_SEC * 0.016, 0, false);
  });

  it("does not jump after a stalled frame: the step is capped at 0.1 seconds", () => {
    render(<CameraRig autoRotate />);

    frame(2);

    expect(rig.rotate).toHaveBeenCalledExactlyOnceWith(AUTO_ROTATE_RAD_PER_SEC * 0.1, 0, false);
  });

  it("VIEW-04 and VIEW-07 does not rotate when auto-rotation is off", () => {
    render(<CameraRig autoRotate={false} />);

    frame(0.016);

    expect(rig.rotate).not.toHaveBeenCalled();
  });

  it("follows the flag as it changes, so a selection pauses the turn and clearing it resumes", () => {
    const { rerender } = render(<CameraRig autoRotate />);
    frame(0.016);
    expect(rig.rotate).toHaveBeenCalledTimes(1);

    rerender(<CameraRig autoRotate={false} />);
    frame(0.016);
    expect(rig.rotate).toHaveBeenCalledTimes(1);

    rerender(<CameraRig autoRotate />);
    frame(0.016);
    expect(rig.rotate).toHaveBeenCalledTimes(2);
  });

  it("stands aside while the user drags the model and resumes when the drag ends", () => {
    render(<CameraRig autoRotate />);

    act(() => callback("onControlStart")());
    frame(0.016);
    expect(rig.rotate).not.toHaveBeenCalled();

    act(() => callback("onControlEnd")());
    frame(0.016);
    expect(rig.rotate).toHaveBeenCalledTimes(1);
  });
});
