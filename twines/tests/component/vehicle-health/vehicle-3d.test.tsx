import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildSceneLayout } from "@/components/vehicle-health/assets/scene-layout";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import type { ShellAsset, VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import { Vehicle3D } from "@/components/vehicle-health/Vehicle3D";
import { useVehicleAssets, type VehicleAssetsState } from "@/components/vehicle-health/three/useVehicleAssets";
import type { PartId } from "@/domain/part-health/catalog";
import type { BodyType } from "@/application/ports";
import { PART_ROWS } from "./fixtures";
import { stubMatchMedia } from "./match-media";

// jsdom has no WebGL, so the canvas, its HTML anchors, the camera rig, the lights and the scenes are
// replaced by plain elements that expose what the container hands them. The loader state is a mock
// the cases set, which stands in for a resolved or a rejected download.
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: ReactNode }) => <div data-testid="canvas">{children}</div>,
  useFrame: () => undefined,
  createPortal: (children: ReactNode) => children,
}));

vi.mock("@react-three/drei", () => ({
  Html: ({ children, portal, position }: { children: ReactNode; portal?: { current: HTMLElement | null }; position?: readonly number[] }) => (
    <div data-testid="hotspot-anchor" data-portal={portal?.current?.getAttribute("aria-label") ?? "none"} data-position={(position ?? []).join(",")}>
      {children}
    </div>
  ),
}));

vi.mock("@/components/vehicle-health/three/useVehicleAssets", () => ({ useVehicleAssets: vi.fn() }));

vi.mock("@/components/vehicle-health/three/CameraRig", () => ({
  CameraRig: ({ autoRotate }: { autoRotate: boolean }) => <div data-testid="camera-rig" data-auto-rotate={String(autoRotate)} />,
}));

vi.mock("@/components/vehicle-health/three/SceneLighting", () => ({
  SceneLighting: ({ theme, ready }: { theme: string; ready: boolean }) => <div data-testid="scene-lighting" data-theme-prop={theme} data-ready={String(ready)} />,
}));

const glbBehavior = vi.hoisted(() => ({ throws: false }));

vi.mock("@/components/vehicle-health/three/GlbVehicle", () => ({
  GlbVehicle: ({ shell }: { shell: { id: string } }) => {
    if (glbBehavior.throws) throw new Error("model render failed");
    return <div data-testid="glb-vehicle" data-shell-id={shell.id} />;
  },
}));

vi.mock("@/components/vehicle-health/VehicleScene", () => ({
  VehicleScene: ({
    model,
    selectedPartId,
    theme,
  }: {
    model: { bodyType: string };
    selectedPartId: string | null;
    theme?: string;
  }) => <div data-testid="vehicle-scene" data-body-type={model.bodyType} data-selected={selectedPartId ?? ""} data-theme-prop={theme ?? "none"} />,
}));

const LABELS = [
  "Engine oil: Red",
  "Oil filter: Orange",
  "Air filter: Yellow",
  "Brake pads: Green",
  "Tires: Green",
  "Battery: Yellow",
  "Coolant: Green",
  "Spark plugs: Green",
];

const COROLLA = MANIFEST.shells[0] as ShellAsset;
/** The production manifest without its systems, so every part is a loose part with a direct hotspot (VIEW-10). */
const LOOSE_MANIFEST: VehicleAssetManifest = { ...MANIFEST, systems: [] };
/** No shell exists, so the primitive model is what renders, whichever shells the production manifest gains. */
const NO_SHELLS: VehicleAssetManifest = { ...LOOSE_MANIFEST, shells: [] };
const COROLLA_URLS = ["/models/sedan-corolla.glb", "/models/engine-bay.glb", "/models/wheel-brake.glb"];
const ready: VehicleAssetsState = { status: "ready", gltfs: Object.fromEntries(COROLLA_URLS.map((url) => [url, {} as GLTF])) };
const loading: VehicleAssetsState = { status: "loading" };
const failed: VehicleAssetsState = { status: "error" };

/** The Corolla manifest plus a generic pickup shell and a specific Toyota Hilux shell, with the same placements. */
const FIXTURE_MANIFEST: VehicleAssetManifest = {
  ...MANIFEST,
  shells: [
    COROLLA,
    { ...COROLLA, id: "pickup-generic", file: "/models/pickup-generic.glb", match: { kind: "generic", bodyType: "pickup" } },
    { ...COROLLA, id: "pickup-hilux", file: "/models/pickup-hilux.glb", match: { kind: "specific", make: "Toyota", model: "Hilux", bodyType: "pickup" } },
  ],
};

interface RenderOptions {
  selectedPartId?: PartId | null;
  bodyType?: BodyType;
  make?: string;
  model?: string;
  manifest?: VehicleAssetManifest;
}

function renderModel({ selectedPartId = null, bodyType = "sedan", make = "Toyota", model = "Corolla", manifest = LOOSE_MANIFEST }: RenderOptions = {}) {
  const onSelect = vi.fn();
  const element = (selected: PartId | null) => (
    <Vehicle3D bodyType={bodyType} make={make} model={model} parts={PART_ROWS} selectedPartId={selected} onSelect={onSelect} manifest={manifest} />
  );
  const view = render(element(selectedPartId));
  return { onSelect, element, ...view };
}

const stage = () => screen.getByRole("group", { name: "Vehicle 3D model" });
const autoRotate = () => screen.getByTestId("camera-rig").getAttribute("data-auto-rotate");
const assetUrlsRequested = () => vi.mocked(useVehicleAssets).mock.calls.at(-1)?.[0];
const root = document.documentElement;

beforeEach(() => {
  stubMatchMedia(false);
  glbBehavior.throws = false;
  vi.mocked(useVehicleAssets).mockReturnValue(ready);
  root.removeAttribute("data-theme");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  root.removeAttribute("data-theme");
});

describe("Vehicle3D shell resolution", () => {
  it("VIEW-03 shows the resolved shell for a vehicle with a specific shell", () => {
    renderModel();

    expect(screen.getByTestId("glb-vehicle")).toHaveAttribute("data-shell-id", "sedan-corolla");
    expect(screen.queryByTestId("vehicle-scene")).not.toBeInTheDocument();
    expect(stage()).toHaveAttribute("data-model-source", "glb");
    expect(stage()).toHaveAttribute("data-shell", "sedan-corolla");
    expect(stage()).toHaveAttribute("data-model-ready", "true");
  });

  it("VIEW-03 shows the generic shell of the body type for a vehicle without a specific one", () => {
    renderModel({ bodyType: "pickup", make: "Isuzu", model: "D-Max", manifest: FIXTURE_MANIFEST });

    expect(screen.getByTestId("glb-vehicle")).toHaveAttribute("data-shell-id", "pickup-generic");
  });

  it("VIEW-03 shows the specific shell of a Toyota Hilux pickup", () => {
    renderModel({ bodyType: "pickup", make: " toyota ", model: "HILUX", manifest: FIXTURE_MANIFEST });

    expect(screen.getByTestId("glb-vehicle")).toHaveAttribute("data-shell-id", "pickup-hilux");
  });

  it("asks the loader for the shell and every assembly the layout names, and nothing before the shell is known", () => {
    renderModel();

    expect(assetUrlsRequested()).toEqual(buildSceneLayout(MANIFEST, COROLLA).assetUrls);
    expect(assetUrlsRequested()).toEqual(COROLLA_URLS);
  });
});

describe("Vehicle3D loading state", () => {
  it("VIEW-44 announces that the model is loading and shows no hotspot or model yet", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(loading);

    renderModel();

    expect(screen.getByRole("status")).toHaveTextContent("Loading 3D model...");
    expect(screen.queryByTestId("glb-vehicle")).not.toBeInTheDocument();
    expect(screen.queryByTestId("vehicle-scene")).not.toBeInTheDocument();
    expect(stage()).toHaveAttribute("data-model-source", "loading");
    expect(stage()).toHaveAttribute("data-model-ready", "false");
    expect(screen.getByTestId("scene-lighting")).toHaveAttribute("data-ready", "false");
  });

  it("VIEW-44 removes the message when the model is ready", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(loading);
    const { rerender, element } = renderModel();
    expect(screen.getByRole("status")).toBeInTheDocument();

    vi.mocked(useVehicleAssets).mockReturnValue(ready);
    rerender(element(null));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByTestId("scene-lighting")).toHaveAttribute("data-ready", "true");
  });

  it("VIEW-44 removes the message when the fallback is shown", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(loading);
    const { rerender, element } = renderModel();

    vi.mocked(useVehicleAssets).mockReturnValue(failed);
    rerender(element(null));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByTestId("vehicle-scene")).toBeInTheDocument();
  });

  it("VIEW-44 marks the stage busy while the model loads and idle once it is ready", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(loading);
    const { rerender, element } = renderModel();
    expect(stage()).toHaveAttribute("aria-busy", "true");

    vi.mocked(useVehicleAssets).mockReturnValue(ready);
    rerender(element(null));

    expect(stage()).toHaveAttribute("aria-busy", "false");
  });

  it("VIEW-44 clears the busy state when the fallback is shown and never sets it for a vehicle without a shell", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(loading);
    const { rerender, element } = renderModel();

    vi.mocked(useVehicleAssets).mockReturnValue(failed);
    rerender(element(null));
    expect(stage()).toHaveAttribute("aria-busy", "false");

    vi.mocked(useVehicleAssets).mockReturnValue(loading);
    cleanup();
    renderModel({ bodyType: "suv", make: "Hyundai", model: "Tucson", manifest: NO_SHELLS });
    expect(stage()).toHaveAttribute("aria-busy", "false");
  });

  it("VIEW-44 marks the stage busy while the model loads and idle once it is ready", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(loading);
    const { rerender, element } = renderModel();
    expect(stage()).toHaveAttribute("aria-busy", "true");

    vi.mocked(useVehicleAssets).mockReturnValue(ready);
    rerender(element(null));

    expect(stage()).toHaveAttribute("aria-busy", "false");
  });

  it("VIEW-44 clears the busy state when the fallback is shown and never sets it for a vehicle without a shell", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(loading);
    const { rerender, element } = renderModel();

    vi.mocked(useVehicleAssets).mockReturnValue(failed);
    rerender(element(null));
    expect(stage()).toHaveAttribute("aria-busy", "false");

    cleanup();
    vi.mocked(useVehicleAssets).mockReturnValue(loading);
    renderModel({ bodyType: "suv", make: "Hyundai", model: "Tucson", manifest: NO_SHELLS });
    expect(stage()).toHaveAttribute("aria-busy", "false");
  });

  it("never announces loading for a vehicle that has no shell to load", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(loading);

    renderModel({ bodyType: "suv", make: "Hyundai", model: "Tucson", manifest: NO_SHELLS });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByTestId("vehicle-scene")).toHaveAttribute("data-body-type", "suv");
  });
});

describe("Vehicle3D primitive fallback", () => {
  it("VIEW-13 and ASSET-15 render the primitive model for the body type when the shell fails to load", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(failed);

    renderModel();

    expect(screen.getByTestId("vehicle-scene")).toHaveAttribute("data-body-type", "sedan");
    expect(screen.queryByTestId("glb-vehicle")).not.toBeInTheDocument();
    expect(stage()).toHaveAttribute("data-model-source", "primitive");
    expect(stage()).toHaveAttribute("data-model-ready", "true");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("VIEW-14 and ASSET-16 render the primitive model, never a partial one, when an assembly fails", () => {
    // The hook reports one error for the whole set, so a failed assembly looks the same as a failed shell.
    vi.mocked(useVehicleAssets).mockReturnValue(failed);

    renderModel();

    expect(screen.queryByTestId("glb-vehicle")).not.toBeInTheDocument();
    expect(screen.getByTestId("vehicle-scene")).toBeInTheDocument();
  });

  it("VIEW-15 keeps all 8 parts reachable as flat hotspots, with no system hotspot or focus control", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(failed);
    const { onSelect } = renderModel();

    const buttons = within(stage()).getAllByRole("button");
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(LABELS);
    for (const button of buttons) fireEvent.click(button);
    expect(onSelect.mock.calls.map(([partId]) => partId)).toEqual(PART_ROWS.map((row) => row.partId));
    expect(screen.queryByRole("button", { name: /overview|back|system/i })).not.toBeInTheDocument();
  });

  it("ASSET-18 renders the primitive model for every vehicle when the manifest has no shell", () => {
    const empty: VehicleAssetManifest = { ...MANIFEST, shells: [] };

    renderModel({ manifest: empty });

    expect(screen.getByTestId("vehicle-scene")).toBeInTheDocument();
    expect(screen.queryByTestId("glb-vehicle")).not.toBeInTheDocument();
    expect(assetUrlsRequested()).toEqual([]);
    expect(stage()).toHaveAttribute("data-model-source", "primitive");
    expect(stage()).toHaveAttribute("data-shell", "");
  });

  it("VIEW-03 shows the generic sedan shell of the production manifest for a sedan that has no shell of its own", () => {
    renderModel({ make: "Unknown", model: "Unknown" });

    expect(screen.getByTestId("glb-vehicle")).toHaveAttribute("data-shell-id", "sedan-generic");
    expect(stage()).toHaveAttribute("data-shell", "sedan-generic");
    expect(screen.queryByTestId("vehicle-scene")).not.toBeInTheDocument();
  });

  it.each([
    ["hatchback", "Honda", "Fit", "hatchback-fit", "hatchback-generic"],
    ["suv", "Hyundai", "Tucson", "suv-tucson", "suv-generic"],
    ["pickup", "Toyota", "Hilux", "pickup-hilux", "pickup-generic"],
  ] as const)("VIEW-03 ASSET-10 ASSET-11 shows the shell of the production manifest for a %s: its own for a %s %s and the generic one otherwise", (bodyType, make, model, specificId, genericId) => {
    const own = renderModel({ bodyType, make, model });
    expect(screen.getByTestId("glb-vehicle")).toHaveAttribute("data-shell-id", specificId);
    own.unmount();

    renderModel({ bodyType, make: "Unknown", model: "Unknown" });

    expect(screen.getByTestId("glb-vehicle")).toHaveAttribute("data-shell-id", genericId);
    expect(screen.queryByTestId("vehicle-scene")).not.toBeInTheDocument();
  });

  it.each(["hatchback", "suv", "pickup"] as const)("VIEW-03 shows the primitive %s model while no shell exists for it", (bodyType) => {
    renderModel({ bodyType, make: "Unknown", model: "Unknown", manifest: NO_SHELLS });

    expect(screen.getByTestId("vehicle-scene")).toHaveAttribute("data-body-type", bodyType);
  });

  it("VIEW-13 falls back to the primitive model when the loaded model throws while rendering", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    glbBehavior.throws = true;

    renderModel();

    expect(screen.getByTestId("vehicle-scene")).toBeInTheDocument();
    expect(within(stage()).getAllByRole("button")).toHaveLength(8);
    expect(consoleError).toHaveBeenCalled();
  });

  it("falls back to the primitive model when the manifest is inconsistent for the shell", () => {
    const broken: VehicleAssetManifest = { ...MANIFEST, shells: [{ ...COROLLA, placements: {} }] };

    renderModel({ manifest: broken });

    expect(screen.getByTestId("vehicle-scene")).toBeInTheDocument();
    expect(assetUrlsRequested()).toEqual([]);
  });
});

describe("Vehicle3D hotspots", () => {
  it("VIEW-04 renders one real button per part, named with the part and its status text", () => {
    renderModel();

    const buttons = within(stage()).getAllByRole("button");
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(LABELS);
    for (const button of buttons) expect(button).toHaveAttribute("type", "button");
  });

  it("VIEW-10 gives every part that belongs to no system a hotspot at its position on the shell", () => {
    renderModel();

    const layout = buildSceneLayout(LOOSE_MANIFEST, COROLLA);
    const anchors = screen.getAllByTestId("hotspot-anchor");
    expect(anchors).toHaveLength(8);
    PART_ROWS.forEach((row, index) => {
      expect(anchors[index]).toHaveAttribute("data-position", (layout.parts[row.partId]?.position ?? []).join(","));
    });
  });

  it("appends every hotspot button to the model's own element, so none loses its content on hand-over", () => {
    renderModel();

    for (const anchor of screen.getAllByTestId("hotspot-anchor")) expect(anchor).toHaveAttribute("data-portal", "Vehicle 3D model");
  });

  it("VIEW-10 opens the part's panel through onSelect and starts with no part pressed", () => {
    const { onSelect } = renderModel();
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Brake pads: Green" }));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("brake-pads");
  });

  it("VIEW-05 marks only the selected part as pressed", () => {
    renderModel({ selectedPartId: "engine-oil" });

    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Engine oil: Red" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Brake pads: Green" })).toHaveAttribute("aria-pressed", "false");
  });

  it("carries the part's status on each button so its color follows the status tokens", () => {
    renderModel();

    expect(screen.getByRole("button", { name: "Engine oil: Red" })).toHaveAttribute("data-status", "red");
    expect(screen.getByRole("button", { name: "Tires: Green" })).toHaveAttribute("data-status", "green");
  });

  it("marks the primitive model's selected part for the scene", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(failed);

    renderModel({ selectedPartId: "engine-oil" });

    expect(screen.getByTestId("vehicle-scene")).toHaveAttribute("data-selected", "engine-oil");
  });
});

describe("Vehicle3D rotation", () => {
  it("VIEW-04 rotates while nothing is selected and pauses once a part is selected", () => {
    const { rerender, element } = renderModel();
    expect(autoRotate()).toBe("true");

    rerender(element("brake-pads"));

    expect(autoRotate()).toBe("false");
  });

  it("VIEW-07 does not auto-rotate when the system prefers reduced motion, and the model and hotspots are still shown", () => {
    stubMatchMedia(true);

    renderModel();

    expect(autoRotate()).toBe("false");
    expect(screen.getByTestId("glb-vehicle")).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(8);
  });

  it("VIEW-07 stops rotating if the preference turns on while the page is open", () => {
    const media = stubMatchMedia(false);
    renderModel();
    expect(autoRotate()).toBe("true");

    act(() => media.change(true));

    expect(autoRotate()).toBe("false");
  });

  it("rotates the primitive model too", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(failed);

    renderModel();

    expect(autoRotate()).toBe("true");
  });
});

describe("Vehicle3D theme", () => {
  async function setTheme(value: string) {
    await act(async () => root.setAttribute("data-theme", value));
  }

  it("THEME-08 gives the lighting the resolved theme and follows it without touching the status of the parts", async () => {
    root.setAttribute("data-theme", "light");
    renderModel();
    expect(screen.getByTestId("scene-lighting")).toHaveAttribute("data-theme-prop", "light");
    const before = screen.getAllByRole("button").map((button) => button.getAttribute("data-status"));

    await setTheme("dark");

    expect(screen.getByTestId("scene-lighting")).toHaveAttribute("data-theme-prop", "dark");
    expect(screen.getAllByRole("button").map((button) => button.getAttribute("data-status"))).toEqual(before);
  });

  it("THEME-08 gives the primitive scene the resolved theme and follows it", async () => {
    vi.mocked(useVehicleAssets).mockReturnValue(failed);
    root.setAttribute("data-theme", "light");
    renderModel();
    expect(screen.getByTestId("vehicle-scene")).toHaveAttribute("data-theme-prop", "light");

    await setTheme("dark");

    expect(screen.getByTestId("vehicle-scene")).toHaveAttribute("data-theme-prop", "dark");
  });
});

it("is an accessible group named for the model", () => {
  renderModel();

  expect(screen.getByRole("group", { name: "Vehicle 3D model" })).toBeInTheDocument();
  expect(screen.getByTestId("canvas")).toBeInTheDocument();
});
