import { forwardRef, useImperativeHandle, type Ref } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bounds } from "@/components/vehicle-health/assets/types";
import type { FocusState } from "@/components/vehicle-health/drill-down/focus-machine";
import { AUTO_ROTATE_RAD_PER_SEC, CameraRig } from "@/components/vehicle-health/three/CameraRig";
import { focusView } from "@/components/vehicle-health/three/focus-view";
import { DEFAULT_SHELL_BOX, MIN_DISTANCE, overviewDistance, overviewPosition } from "@/components/vehicle-health/three/overview-framing";

// drei's CameraControls is replaced by a recorder: its props are written to data attributes, the
// callbacks it receives are kept, and its imperative methods are spies. useFrame keeps the latest
// callback, so a case can run a frame by hand.
const rig = vi.hoisted(() => ({
  setLookAt: vi.fn(),
  dollyTo: vi.fn(),
  rotate: vi.fn(),
  rotateTo: vi.fn(),
  fitToBox: vi.fn(),
  azimuth: 0,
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
    useImperativeHandle(ref, () => ({
      setLookAt: rig.setLookAt,
      dollyTo: rig.dollyTo,
      rotate: rig.rotate,
      rotateTo: rig.rotateTo,
      fitToBox: rig.fitToBox,
      get azimuthAngle() {
        return rig.azimuth;
      },
    }));
    return <div data-testid="camera-controls" />;
  }),
}));

const frame = (delta: number) => act(() => rig.frame?.({}, delta));
const callback = (name: string) => rig.props[name] as () => void;

beforeEach(() => {
  rig.setLookAt.mockReset();
  rig.dollyTo.mockReset();
  rig.rotate.mockReset();
  rig.rotateTo.mockReset();
  rig.fitToBox.mockReset();
  rig.azimuth = 0;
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

  it("frames the box it is given, and the default box before a model is measured", () => {
    const box: Bounds = { min: [-2.2, 0, -0.9], max: [2.2, 1.4, 0.9] };
    const { unmount } = render(<CameraRig autoRotate />);
    const [dx, dy, dz] = overviewPosition(overviewDistance(800 / 500, DEFAULT_SHELL_BOX));
    expect(rig.setLookAt).toHaveBeenCalledExactlyOnceWith(dx, dy, dz, 0, 0.9, 0, false);
    unmount();
    rig.setLookAt.mockClear();

    render(<CameraRig autoRotate frameBox={box} />);

    const [x, y, z] = overviewPosition(overviewDistance(800 / 500, box));
    expect(rig.setLookAt).toHaveBeenCalledExactlyOnceWith(x, y, z, 0, 0.9, 0, false);
  });

  it("VIEW-45 refits the distance when the model's box arrives after the camera was placed, before the user touches it", () => {
    const box: Bounds = { min: [-2.2, 0, -0.9], max: [2.2, 1.4, 0.9] };
    const { rerender } = render(<CameraRig autoRotate />);
    rig.setLookAt.mockClear();

    rerender(<CameraRig autoRotate frameBox={box} />);

    expect(rig.setLookAt).not.toHaveBeenCalled();
    expect(rig.dollyTo).toHaveBeenCalledExactlyOnceWith(overviewDistance(800 / 500, box), false);
  });

  it("VIEW-45 leaves a camera the user has moved alone when the model's box arrives", () => {
    const { rerender } = render(<CameraRig autoRotate />);
    act(() => callback("onControlStart")());
    act(() => callback("onControlEnd")());

    rerender(<CameraRig autoRotate frameBox={{ min: [-2.2, 0, -0.9], max: [2.2, 1.4, 0.9] }} />);

    expect(rig.dollyTo).not.toHaveBeenCalled();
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

describe("CameraRig focus", () => {
  // A wheel on the +Z side: the camera turns to face it from outside, then fits the box.
  const WHEEL_BOX: Bounds = { min: [1.065, 0, 0.445], max: [1.705, 0.64, 1.085] };
  const ENGINE_BOX: Bounds = { min: [0.95, 0.27, -0.72], max: [1.89, 0.75, 0.72] };
  const focusing: FocusState = { phase: "focusing", systemId: "wheels" };
  const focused: FocusState = { phase: "focused", systemId: "wheels" };
  const exiting: FocusState = { phase: "exiting", systemId: "wheels" };
  const idle: FocusState = { phase: "idle" };

  /** A promise the case settles by hand, standing in for the camera's "at rest" promise. */
  function pending() {
    let resolve: () => void = () => undefined;
    const promise = new Promise<void>((done) => {
      resolve = done;
    });
    return { promise, resolve };
  }

  interface Options {
    focus: FocusState;
    focusBox?: Bounds | null;
    reducedMotion?: boolean;
    onTransitionEnd?: (phase: "focusing" | "exiting", systemId: string) => void;
  }
  const element = ({ focus, focusBox = WHEEL_BOX, reducedMotion = false, onTransitionEnd = () => undefined }: Options) => (
    <CameraRig autoRotate={false} focus={focus} focusBox={focusBox} reducedMotion={reducedMotion} onTransitionEnd={onTransitionEnd} />
  );
  /** Let the promises the effect is waiting on run. */
  const settle = () => act(async () => undefined);

  it("VIEW-20 turns to face the system and fits its box with a transition when focusing starts", () => {
    rig.fitToBox.mockReturnValue(pending().promise);
    rig.rotateTo.mockReturnValue(pending().promise);

    render(element({ focus: focusing }));

    const { azimuth, polar } = focusView(WHEEL_BOX);
    expect(rig.rotateTo).toHaveBeenCalledExactlyOnceWith(azimuth, polar, true);
    const [box, enableTransition] = rig.fitToBox.mock.calls[0] ?? [];
    expect(enableTransition).toBe(true);
    expect(box.min.toArray()).toEqual([...WHEEL_BOX.min]);
    expect(box.max.toArray()).toEqual([...WHEEL_BOX.max]);
    expect((rig.rotateTo.mock.invocationCallOrder[0] ?? 0) < (rig.fitToBox.mock.invocationCallOrder[0] ?? 0)).toBe(true);
  });

  it("VIEW-20 takes the short way round to the facing angle after the model has turned several times", () => {
    rig.fitToBox.mockReturnValue(pending().promise);
    rig.azimuth = 5.8;

    render(element({ focus: focusing }));

    expect(rig.rotateTo.mock.calls[0]?.[0]).toBeCloseTo(2 * Math.PI, 10);
  });

  it("VIEW-17 fits and turns in a single step, with no transition, when motion is reduced", () => {
    rig.fitToBox.mockReturnValue(Promise.resolve());

    render(element({ focus: focusing, reducedMotion: true }));

    expect(rig.rotateTo.mock.calls[0]?.[2]).toBe(false);
    expect(rig.fitToBox.mock.calls[0]?.[1]).toBe(false);
  });

  it("VIEW-20 reports the arrival once, tagged with the phase and the system, when the camera comes to rest", async () => {
    const move = pending();
    rig.fitToBox.mockReturnValue(move.promise);
    const onTransitionEnd = vi.fn();
    render(element({ focus: focusing, onTransitionEnd }));
    expect(onTransitionEnd).not.toHaveBeenCalled();

    move.resolve();
    await settle();

    expect(onTransitionEnd).toHaveBeenCalledExactlyOnceWith("focusing", "wheels");
  });

  it("VIEW-29 does not report an arrival from a move that was interrupted by leaving", async () => {
    const first = pending();
    rig.fitToBox.mockReturnValue(first.promise);
    rig.setLookAt.mockReturnValue(new Promise(() => undefined));
    const onTransitionEnd = vi.fn();
    const { rerender } = render(element({ focus: focusing, onTransitionEnd }));

    rerender(element({ focus: exiting, onTransitionEnd }));
    first.resolve();
    await settle();

    expect(onTransitionEnd).not.toHaveBeenCalled();
  });

  it("VIEW-24 flies back to the overview pose with a transition when leaving, and reports the arrival", async () => {
    const move = pending();
    rig.setLookAt.mockReturnValue(move.promise);
    const onTransitionEnd = vi.fn();
    render(element({ focus: exiting, onTransitionEnd }));

    const [x, y, z] = overviewPosition(overviewDistance(800 / 500));
    expect(rig.setLookAt).toHaveBeenCalledWith(x, y, z, 0, 0.9, 0, true);
    expect(onTransitionEnd).not.toHaveBeenCalled();

    move.resolve();
    await settle();

    expect(onTransitionEnd).toHaveBeenCalledExactlyOnceWith("exiting", "wheels");
  });

  it("VIEW-17 returns to the overview in a single step when motion is reduced", async () => {
    rig.setLookAt.mockReturnValue(Promise.resolve());
    const onTransitionEnd = vi.fn();

    render(element({ focus: exiting, reducedMotion: true, onTransitionEnd }));
    await settle();

    expect(rig.setLookAt.mock.calls.at(-1)?.[6]).toBe(false);
    expect(onTransitionEnd).toHaveBeenCalledExactlyOnceWith("exiting", "wheels");
  });

  it("VIEW-18 re-issues the move without a transition when motion turns reduced during it, and reports once", async () => {
    const first = pending();
    rig.fitToBox.mockReturnValueOnce(first.promise).mockReturnValue(Promise.resolve());
    const onTransitionEnd = vi.fn();
    const { rerender } = render(element({ focus: focusing, onTransitionEnd }));
    expect(rig.fitToBox).toHaveBeenCalledTimes(1);

    rerender(element({ focus: focusing, reducedMotion: true, onTransitionEnd }));
    await settle();

    expect(rig.fitToBox).toHaveBeenCalledTimes(2);
    expect(rig.fitToBox.mock.calls[1]?.[1]).toBe(false);
    expect(onTransitionEnd).toHaveBeenCalledExactlyOnceWith("focusing", "wheels");
    first.resolve();
    await settle();
    expect(onTransitionEnd).toHaveBeenCalledTimes(1);
  });

  it("VIEW-18 re-issues the way back without a transition when motion turns reduced while leaving", async () => {
    rig.setLookAt.mockReturnValueOnce(new Promise(() => undefined)).mockReturnValue(Promise.resolve());
    const onTransitionEnd = vi.fn();
    const { rerender } = render(element({ focus: exiting, onTransitionEnd }));

    rerender(element({ focus: exiting, reducedMotion: true, onTransitionEnd }));
    await settle();

    expect(rig.setLookAt.mock.calls.at(-1)?.[6]).toBe(false);
    expect(onTransitionEnd).toHaveBeenCalledExactlyOnceWith("exiting", "wheels");
  });

  it("does not move the camera when the phase moves on to focused, or when the view is idle", () => {
    rig.fitToBox.mockReturnValue(Promise.resolve());
    const { rerender } = render(element({ focus: focusing }));
    rig.fitToBox.mockClear();
    rig.rotateTo.mockClear();
    rig.setLookAt.mockClear();

    rerender(element({ focus: focused }));
    rerender(element({ focus: idle }));

    expect(rig.fitToBox).not.toHaveBeenCalled();
    expect(rig.rotateTo).not.toHaveBeenCalled();
    expect(rig.setLookAt).not.toHaveBeenCalled();
  });

  it("reports the arrival at once when there is no box to fit, so the view cannot get stuck focusing", async () => {
    const onTransitionEnd = vi.fn();

    render(element({ focus: focusing, focusBox: null, onTransitionEnd }));
    await settle();

    expect(rig.fitToBox).not.toHaveBeenCalled();
    expect(onTransitionEnd).toHaveBeenCalledExactlyOnceWith("focusing", "wheels");
  });

  it("frames the engine bay from above, with the nose toward the viewer", () => {
    rig.fitToBox.mockReturnValue(Promise.resolve());

    render(element({ focus: { phase: "focusing", systemId: "engine-bay" }, focusBox: ENGINE_BOX }));

    expect(rig.rotateTo).toHaveBeenCalledExactlyOnceWith(Math.PI / 2, 0, true);
  });

  it("VIEW-20 allows the camera to come closer than the overview limit while a system is open, and restores the limit in the overview", () => {
    rig.fitToBox.mockReturnValue(Promise.resolve());
    const { rerender } = render(element({ focus: idle }));
    expect(rig.props.minDistance).toBe(MIN_DISTANCE);

    rerender(element({ focus: focusing }));
    expect(rig.props.minDistance).toBe(0.5);

    rerender(element({ focus: focused }));
    expect(rig.props.minDistance).toBe(0.5);

    rerender(element({ focus: exiting }));
    expect(rig.props.minDistance).toBe(0.5);

    rerender(element({ focus: idle }));
    expect(rig.props.minDistance).toBe(MIN_DISTANCE);
  });
});
