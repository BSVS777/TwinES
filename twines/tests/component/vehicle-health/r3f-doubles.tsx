import type { ReactNode } from "react";
import type { Bounds } from "@/components/vehicle-health/assets/types";
import type { FocusState } from "@/components/vehicle-health/drill-down/focus-machine";

/**
 * Plain-element doubles for the pieces of the viewer that need WebGL, shared by the container tests
 * and the health view tests. Each test file registers them with `vi.mock(path, async () => (await
 * import("./r3f-doubles")).<module>)`, so the container renders in jsdom and the tests read what it
 * hands to the camera rig and to the model.
 */

/** The props the container passed to the camera rig last, and the callback it gave it to report arrivals. */
export interface RigProps {
  autoRotate: boolean;
  focus: FocusState;
  focusBox: Bounds | null;
  frameBox: Bounds | null;
  reducedMotion: boolean;
  onTransitionEnd: (phase: "focusing" | "exiting", systemId: string) => void;
}

export const rig: { props: RigProps | null } = { props: null };

/** The props the container passed to the model last. */
export const model: { props: Record<string, unknown> | null } = { props: null };

export const fiberModule = {
  Canvas: ({ children }: { children: ReactNode }) => <div data-testid="canvas">{children}</div>,
  useFrame: () => undefined,
  createPortal: (children: ReactNode) => children,
};

export const dreiModule = {
  Html: ({ children, portal, position }: { children: ReactNode; portal?: { current: HTMLElement | null }; position?: readonly number[] }) => (
    <div data-testid="hotspot-anchor" data-portal={portal?.current?.getAttribute("aria-label") ?? "none"} data-position={(position ?? []).join(",")}>
      {children}
    </div>
  ),
};

export const cameraRigModule = {
  CameraRig: (props: RigProps) => {
    rig.props = props;
    return <div data-testid="camera-rig" data-auto-rotate={String(props.autoRotate)} data-focus-phase={props.focus.phase} data-reduced-motion={String(props.reducedMotion)} />;
  },
};

export const glbVehicleModule = {
  GlbVehicle: (props: { shell: { id: string }; focus?: FocusState; selectedPartId?: string | null }) => {
    model.props = props;
    return <div data-testid="glb-vehicle" data-shell-id={props.shell.id} data-focus-phase={props.focus?.phase ?? "none"} data-selected={props.selectedPartId ?? ""} />;
  },
};

export const sceneLightingModule = {
  SceneLighting: ({ theme, ready }: { theme: string; ready: boolean }) => <div data-testid="scene-lighting" data-theme-prop={theme} data-ready={String(ready)} />,
};

export const vehicleSceneModule = {
  VehicleScene: ({ model: bodyModel, selectedPartId }: { model: { bodyType: string }; selectedPartId: string | null }) => (
    <div data-testid="vehicle-scene" data-body-type={bodyModel.bodyType} data-selected={selectedPartId ?? ""} />
  ),
};
