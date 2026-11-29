import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { BoxGeometry, Group, Mesh } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { buildSceneLayout } from "@/components/vehicle-health/assets/scene-layout";
import type { ShellAsset, SystemDefinition, VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import type { PartRow } from "@/components/vehicle-health/part-rows";
import { Vehicle3D } from "@/components/vehicle-health/Vehicle3D";
import { useVehicleAssets } from "@/components/vehicle-health/three/useVehicleAssets";
import type { PartId } from "@/domain/part-health/catalog";
import { PART_ROWS } from "./fixtures";
import { stubMatchMedia } from "./match-media";
import { model, rig } from "./r3f-doubles";

// jsdom has no WebGL: the canvas, the anchors, the camera rig and the models are plain elements (see
// r3f-doubles). The rig double keeps the props the container gave it, so a case can read the focus it
// asked for and report the camera's arrival the way the real rig does.
vi.mock("@react-three/fiber", async () => (await import("./r3f-doubles")).fiberModule);
vi.mock("@react-three/drei", async () => (await import("./r3f-doubles")).dreiModule);
vi.mock("@/components/vehicle-health/three/CameraRig", async () => (await import("./r3f-doubles")).cameraRigModule);
vi.mock("@/components/vehicle-health/three/GlbVehicle", async () => (await import("./r3f-doubles")).glbVehicleModule);
vi.mock("@/components/vehicle-health/three/SceneLighting", async () => (await import("./r3f-doubles")).sceneLightingModule);
vi.mock("@/components/vehicle-health/VehicleScene", async () => (await import("./r3f-doubles")).vehicleSceneModule);
vi.mock("@/components/vehicle-health/three/useVehicleAssets", () => ({ useVehicleAssets: vi.fn() }));

const COROLLA = MANIFEST.shells[0] as ShellAsset;
const LAYOUT = buildSceneLayout(MANIFEST, COROLLA);
const ENGINE_PARTS: PartId[] = ["engine-oil", "oil-filter", "air-filter", "spark-plugs", "coolant", "battery"];
const URLS = ["/models/sedan-corolla.glb", "/models/engine-bay.glb", "/models/wheel-brake.glb"];
const ready = { status: "ready", gltfs: Object.fromEntries(URLS.map((url) => [url, {} as GLTF])) } as const;

/** The fixture rows with some statuses replaced. */
const rowsWith = (statuses: Partial<Record<PartId, PartRow["status"]>>): PartRow[] => PART_ROWS.map((row) => ({ ...row, status: statuses[row.partId] ?? "green" }));

function renderModel({
  parts = PART_ROWS,
  selectedPartId = null,
  manifest,
}: { parts?: readonly PartRow[]; selectedPartId?: PartId | null; manifest?: VehicleAssetManifest } = {}) {
  const onSelect = vi.fn();
  const element = (selected: PartId | null) => (
    <Vehicle3D bodyType="sedan" make="Toyota" model="Corolla" parts={parts} selectedPartId={selected} onSelect={onSelect} manifest={manifest} />
  );
  const view = render(element(selectedPartId));
  return { onSelect, element, ...view };
}

const stage = () => screen.getByRole("group", { name: "Vehicle 3D model" });
const phase = () => stage().getAttribute("data-focus-phase");
const rigProps = () => {
  if (!rig.props) throw new Error("the camera rig was not rendered");
  return rig.props;
};
const systemButton = (name: RegExp | string) => screen.getByRole("button", { name });
const buttonNames = () => within(stage()).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent);

/** The camera reports that the move of this phase is done, as the real rig does when its promise resolves. */
function arrive(arrivedPhase: "focusing" | "exiting", systemId: string) {
  act(() => rigProps().onTransitionEnd(arrivedPhase, systemId));
}

/** Enter the engine bay and let the camera arrive. */
function enterEngineBay() {
  fireEvent.click(systemButton(/^Engine bay/));
  arrive("focusing", "engine-bay");
}

const escape = (target: Element = document.body) => fireEvent.keyDown(target, { key: "Escape" });

beforeEach(() => {
  stubMatchMedia(false);
  rig.props = null;
  vi.mocked(useVehicleAssets).mockReturnValue(ready);
  document.documentElement.removeAttribute("data-theme");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Vehicle3D system hotspots", () => {
  it("VIEW-19 offers one hotspot per system in the overview, each named with the system label", () => {
    renderModel();

    expect(phase()).toBe("idle");
    expect(buttonNames()).toHaveLength(2);
    expect(systemButton(/Engine bay/)).toBeInTheDocument();
    expect(systemButton(/Wheels and brakes/)).toBeInTheDocument();
    expect(screen.getAllByTestId("hotspot-anchor").map((anchor) => anchor.getAttribute("data-position"))).toEqual(
      LAYOUT.systems.map((system) => system.anchor.join(",")),
    );
  });

  it("VIEW-42 makes every system hotspot a real button that is collapsed in the overview", () => {
    renderModel();

    for (const button of within(stage()).getAllByRole("button")) {
      expect(button.tagName).toBe("BUTTON");
      expect(button).toHaveAttribute("type", "button");
      expect(button).toHaveAttribute("aria-expanded", "false");
    }
  });

  it("VIEW-10 keeps a direct hotspot for a part that belongs to no system next to the system hotspots", () => {
    const manifest: VehicleAssetManifest = { ...MANIFEST, systems: MANIFEST.systems.filter((system) => system.id === "engine-bay") };

    renderModel({ manifest });

    expect(buttonNames()).toEqual(["Engine bay, attention: Red", "Brake pads: Green", "Tires: Green"]);
  });

  it("VIEW-15 offers no system hotspot and no back control when the primitive model is shown", () => {
    vi.mocked(useVehicleAssets).mockReturnValue({ status: "error" });

    renderModel();

    expect(within(stage()).getAllByRole("button")).toHaveLength(8);
    expect(screen.queryByRole("button", { name: /Engine bay|Wheels and brakes|overview/ })).not.toBeInTheDocument();
    expect(phase()).toBe("idle");
  });
});

describe("Vehicle3D entering and leaving a system", () => {
  it("VIEW-20 enters the system on a click: the phase is focusing and the camera is asked to frame the system's box", () => {
    renderModel();

    fireEvent.click(systemButton(/^Engine bay/));

    expect(phase()).toBe("focusing");
    expect(rigProps().focus).toEqual({ phase: "focusing", systemId: "engine-bay" });
    expect(rigProps().focusBox).toEqual(LAYOUT.systems.find((system) => system.id === "engine-bay")?.focusBox);
  });

  it("VIEW-20 makes the 6 engine-bay part hotspots selectable once the camera arrives", () => {
    const { onSelect } = renderModel();

    enterEngineBay();

    expect(phase()).toBe("focused");
    const buttons = within(stage()).getAllByRole("button").filter((button) => button.getAttribute("aria-pressed") !== null);
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Engine oil: Red",
      "Oil filter: Orange",
      "Air filter: Yellow",
      "Battery: Yellow",
      "Coolant: Green",
      "Spark plugs: Green",
    ]);
    fireEvent.click(buttons[0] as HTMLElement);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("engine-oil");
  });

  it("VIEW-20 places each part hotspot at the part's position from the layout", () => {
    renderModel();

    enterEngineBay();

    const catalogOrder = PART_ROWS.map((row) => row.partId).filter((partId) => ENGINE_PARTS.includes(partId));
    expect(screen.getAllByTestId("hotspot-anchor").map((anchor) => anchor.getAttribute("data-position"))).toEqual(
      catalogOrder.map((partId) => LAYOUT.parts[partId]?.position.join(",")),
    );
  });

  it("VIEW-21 activates a system hotspot the way a browser does for Enter and for Space: a native button click", () => {
    for (const key of ["Enter", " "]) {
      const { unmount } = renderModel();
      const wheels = systemButton(/^Wheels and brakes/);
      fireEvent.keyDown(wheels, { key });
      fireEvent.click(wheels);
      arrive("focusing", "wheels");

      expect(phase()).toBe("focused");
      expect(within(stage()).getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(
        expect.arrayContaining(["Tires: Green", "Brake pads: Green"]),
      );
      unmount();
    }
  });

  it("VIEW-23 offers only the focused system's parts: no wheels hotspot and no wheels part hotspot", () => {
    renderModel();

    enterEngineBay();

    const names = buttonNames();
    expect(names).not.toContain("Tires: Green");
    expect(names).not.toContain("Brake pads: Green");
    expect(screen.queryByRole("button", { name: /Wheels and brakes/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Engine bay/ })).not.toBeInTheDocument();
  });

  it("VIEW-24 leaves on Escape: the phase is exiting, the system hotspots are offered again and the camera returns", () => {
    renderModel();
    enterEngineBay();

    escape();

    expect(phase()).toBe("exiting");
    expect(rigProps().focus).toEqual({ phase: "exiting", systemId: "engine-bay" });
    expect(systemButton(/^Engine bay/)).toBeInTheDocument();
    expect(systemButton(/Wheels and brakes/)).toBeInTheDocument();

    arrive("exiting", "engine-bay");
    expect(phase()).toBe("idle");
  });

  it("VIEW-24 leaves on Escape while the camera is still arriving", () => {
    renderModel();
    fireEvent.click(systemButton(/^Engine bay/));

    escape();

    expect(phase()).toBe("exiting");
    arrive("focusing", "engine-bay");
    expect(phase()).toBe("exiting");
  });

  it("VIEW-25 offers a visible, named back control while a system is focused and none in the overview", () => {
    renderModel();
    expect(screen.queryByRole("button", { name: "Back to overview" })).not.toBeInTheDocument();

    fireEvent.click(systemButton(/^Engine bay/));

    const back = screen.getByRole("button", { name: "Back to overview" });
    expect(back).toHaveAttribute("type", "button");
    expect(back).toHaveTextContent("Back to overview");
    expect(back).not.toHaveAttribute("tabindex", "-1");
  });

  it("VIEW-25 leaves when the back control is activated, as on Escape", () => {
    renderModel();
    enterEngineBay();

    fireEvent.click(screen.getByRole("button", { name: "Back to overview" }));

    expect(phase()).toBe("exiting");
    expect(systemButton(/^Engine bay/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back to overview" })).not.toBeInTheDocument();
  });

  it("VIEW-26 ignores Escape typed in an editable field while a system is focused", () => {
    renderModel();
    enterEngineBay();
    const input = document.createElement("input");
    const select = document.createElement("select");
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    document.body.append(input, select, editable);

    for (const target of [input, select, editable]) escape(target);

    expect(phase()).toBe("focused");
    input.remove();
    select.remove();
    editable.remove();
  });

  it("VIEW-26 does nothing on Escape in the overview", () => {
    renderModel();

    escape();

    expect(phase()).toBe("idle");
    expect(systemButton(/^Engine bay/)).toBeInTheDocument();
  });

  it("VIEW-26 stops listening to Escape once the model is gone", () => {
    const remove = vi.spyOn(document, "removeEventListener");
    const { unmount } = renderModel();
    enterEngineBay();

    unmount();

    expect(remove).toHaveBeenCalledWith("keydown", expect.any(Function));
  });

  it("VIEW-27 keeps the selection when a system is entered and left, and never selects on its own", () => {
    const { onSelect } = renderModel({ selectedPartId: "engine-oil" });
    expect(screen.getByTestId("camera-rig")).toBeInTheDocument();

    enterEngineBay();
    escape();
    arrive("exiting", "engine-bay");

    expect(onSelect).not.toHaveBeenCalled();
    expect(phase()).toBe("idle");
  });

  it("VIEW-29 repeated activation during the transition has no further effect", () => {
    renderModel();
    const engine = systemButton(/^Engine bay/);

    fireEvent.click(engine);
    fireEvent.click(engine);
    fireEvent.click(engine);

    expect(phase()).toBe("focusing");
    expect(rigProps().focus).toEqual({ phase: "focusing", systemId: "engine-bay" });
    arrive("focusing", "engine-bay");
    arrive("focusing", "engine-bay");
    expect(phase()).toBe("focused");
  });

  it("VIEW-29 Escape during the transition ends in one consistent state, the overview", () => {
    renderModel();
    fireEvent.click(systemButton(/^Engine bay/));

    escape();
    escape();
    arrive("focusing", "engine-bay");
    arrive("exiting", "engine-bay");

    expect(phase()).toBe("idle");
    expect(screen.queryByRole("button", { name: "Back to overview" })).not.toBeInTheDocument();
  });

  it("VIEW-29 ignores a system hotspot clicked while the view is leaving", () => {
    renderModel();
    enterEngineBay();
    escape();

    fireEvent.click(systemButton(/Wheels and brakes/));

    expect(phase()).toBe("exiting");
  });
});

describe("Vehicle3D keyboard focus", () => {
  it("VIEW-30 moves keyboard focus to the back control when a system is entered", () => {
    renderModel();
    const engine = systemButton(/^Engine bay/);
    engine.focus();

    fireEvent.click(engine);

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Back to overview" }));
  });

  it("VIEW-30 returns keyboard focus to the system hotspot after Escape", () => {
    renderModel();
    fireEvent.click(systemButton(/^Engine bay/));
    arrive("focusing", "engine-bay");

    escape();

    expect(document.activeElement).toBe(systemButton(/^Engine bay/));
  });

  it("VIEW-30 returns keyboard focus to the system hotspot after the back control", () => {
    renderModel();
    fireEvent.click(systemButton(/Wheels and brakes/));
    arrive("focusing", "wheels");

    fireEvent.click(screen.getByRole("button", { name: "Back to overview" }));

    expect(document.activeElement).toBe(systemButton(/^Wheels and brakes/));
  });
});

describe("Vehicle3D camera and rotation while focused", () => {
  it("VIEW-28 pauses the rotation while a system is focused and resumes after leaving with nothing selected", () => {
    renderModel();
    expect(rigProps().autoRotate).toBe(true);

    fireEvent.click(systemButton(/^Engine bay/));
    expect(rigProps().autoRotate).toBe(false);
    arrive("focusing", "engine-bay");
    expect(rigProps().autoRotate).toBe(false);

    escape();
    expect(rigProps().autoRotate).toBe(false);
    arrive("exiting", "engine-bay");
    expect(rigProps().autoRotate).toBe(true);
  });

  it("VIEW-28 keeps the rotation paused after leaving when a part is selected", () => {
    renderModel({ selectedPartId: "tires" });

    fireEvent.click(systemButton(/^Engine bay/));
    arrive("focusing", "engine-bay");
    escape();
    arrive("exiting", "engine-bay");

    expect(phase()).toBe("idle");
    expect(rigProps().autoRotate).toBe(false);
  });

  it("VIEW-17 tells the camera rig whether motion is reduced", () => {
    stubMatchMedia(true);

    renderModel();

    expect(rigProps().reducedMotion).toBe(true);
    expect(rigProps().autoRotate).toBe(false);
  });

  it("VIEW-18 tells the camera rig when the preference turns on during a transition, so it can finish at once", () => {
    const media = stubMatchMedia(false);
    renderModel();
    fireEvent.click(systemButton(/^Engine bay/));
    expect(rigProps().reducedMotion).toBe(false);

    act(() => media.change(true));

    expect(rigProps().reducedMotion).toBe(true);
    expect(rigProps().focus).toEqual({ phase: "focusing", systemId: "engine-bay" });
  });

  it("returns to the overview when the model switches to the primitive fallback while a system is focused", () => {
    const { rerender, element } = renderModel();
    enterEngineBay();

    vi.mocked(useVehicleAssets).mockReturnValue({ status: "error" });
    rerender(element(null));

    expect(phase()).toBe("idle");
    expect(screen.queryByRole("button", { name: "Back to overview" })).not.toBeInTheDocument();
  });
});

describe("Vehicle3D system attention and the selected-part marker", () => {
  it("VIEW-31 shows the worst child status as text and in the accessible name", () => {
    renderModel();

    const engine = systemButton(/^Engine bay/);
    expect(engine).toHaveAccessibleName("Engine bay, attention: Red");
    expect(engine).toHaveTextContent("Red");
    expect(within(engine).getByText("Red")).toBeInTheDocument();
  });

  it("VIEW-32 shows Yellow when yellow is the worst status", () => {
    renderModel({ parts: rowsWith({ tires: "yellow" }) });

    expect(systemButton(/^Wheels and brakes/)).toHaveAccessibleName("Wheels and brakes, attention: Yellow");
    expect(systemButton(/^Wheels and brakes/)).toHaveTextContent("Yellow");
  });

  it("VIEW-33 shows no indicator when every part of the system is green", () => {
    renderModel();

    const wheels = systemButton(/^Wheels and brakes/);
    expect(wheels).toHaveAccessibleName("Wheels and brakes");
    expect(wheels).toHaveTextContent(/^Wheels and brakes$/);
  });

  it("VIEW-34 drops the indicator when the page data refreshes with the part serviced", () => {
    const { rerender, onSelect } = renderModel({ parts: rowsWith({ "engine-oil": "orange" }) });
    expect(systemButton(/^Engine bay/)).toHaveAccessibleName("Engine bay, attention: Orange");

    rerender(<Vehicle3D bodyType="sedan" make="Toyota" model="Corolla" parts={rowsWith({})} selectedPartId={null} onSelect={onSelect} />);

    expect(systemButton(/^Engine bay/)).toHaveAccessibleName("Engine bay");
  });

  it("VIEW-35 writes the status out as visible text and in the name, never color only", () => {
    renderModel({ parts: rowsWith({ coolant: "orange" }) });

    const engine = systemButton(/^Engine bay/);
    expect(engine).toHaveAccessibleName("Engine bay, attention: Orange");
    expect(engine).toHaveTextContent("Orange");
  });

  it("VIEW-36 leaves the part rows untouched by the indicators", () => {
    const rows = rowsWith({ coolant: "orange" });
    const before = JSON.stringify(rows);

    renderModel({ parts: rows });

    expect(JSON.stringify(rows)).toBe(before);
  });

  it("VIEW-37 marks the system that holds the selected part, in text and in the accessible name, and not the other", () => {
    renderModel({ selectedPartId: "engine-oil" });

    const engine = systemButton(/^Engine bay/);
    expect(engine).toHaveAccessibleName("Engine bay, attention: Red, contains the selected part: Engine oil");
    expect(engine).toHaveTextContent("Selected part inside");
    expect(systemButton(/^Wheels and brakes/)).toHaveAccessibleName("Wheels and brakes");
    expect(systemButton(/^Wheels and brakes/)).not.toHaveTextContent("Selected part inside");
  });

  it("VIEW-38 shows no marker when nothing is selected", () => {
    renderModel();

    for (const button of within(stage()).getAllByRole("button")) expect(button).not.toHaveTextContent("Selected part inside");
  });

  it("VIEW-39 moves the marker with the selection", () => {
    const { rerender, element } = renderModel({ selectedPartId: "engine-oil" });
    expect(systemButton(/^Engine bay/)).toHaveTextContent("Selected part inside");

    rerender(element("brake-pads"));

    expect(systemButton(/^Wheels and brakes/)).toHaveTextContent("Selected part inside");
    expect(systemButton(/^Engine bay/)).not.toHaveTextContent("Selected part inside");
  });

  it("VIEW-40 shows the attention indicator and the marker together", () => {
    renderModel({ parts: rowsWith({ "engine-oil": "orange" }), selectedPartId: "engine-oil" });

    const engine = systemButton(/^Engine bay/);
    expect(engine).toHaveTextContent("Orange");
    expect(engine).toHaveTextContent("Selected part inside");
    expect(engine).toHaveAccessibleName("Engine bay, attention: Orange, contains the selected part: Engine oil");
  });

  it("VIEW-41 shows the selected part itself instead of the marker once its system is focused", () => {
    renderModel({ selectedPartId: "engine-oil" });

    enterEngineBay();

    expect(screen.queryByText("Selected part inside")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Engine oil: Red" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Coolant: Green" })).toHaveAttribute("aria-pressed", "false");
  });

  it("VIEW-42 names each part hotspot of a focused system with the part and its status text, as a button", () => {
    renderModel();

    enterEngineBay();

    const part = screen.getByRole("button", { name: "Battery: Yellow" });
    expect(part.tagName).toBe("BUTTON");
    expect(part).toHaveAttribute("type", "button");
    expect(part).toHaveAttribute("data-status", "yellow");
  });
});

describe("Vehicle3D with a manifest that has a third system", () => {
  /** A system of the two wheel parts, so the engine bay's six parts are loose in this manifest. */
  const FIXTURE_SYSTEM: SystemDefinition = {
    id: "fixture-system",
    label: "Fixture system",
    partIds: ["tires", "brake-pads"],
    assembly: "wheel-brake",
    focusInstance: 1,
    focusAnchor: [0, 0, 0.1],
  };
  const FIXTURE: VehicleAssetManifest = { ...MANIFEST, systems: [FIXTURE_SYSTEM] };

  it("ASSET-07 offers a hotspot for the fixture system, focuses it and exposes its two part hotspots with no production change", () => {
    const { onSelect } = renderModel({ manifest: FIXTURE });
    const layout = buildSceneLayout(FIXTURE, COROLLA);

    const hotspot = systemButton(/^Fixture system/);
    expect(hotspot).toBeInTheDocument();
    expect(hotspot.closest('[data-testid="hotspot-anchor"]')).toHaveAttribute("data-position", layout.systems[0]?.anchor.join(","));

    fireEvent.click(hotspot);
    arrive("focusing", "fixture-system");

    expect(phase()).toBe("focused");
    expect(rigProps().focusBox).toEqual(layout.systems[0]?.focusBox);
    expect(buttonNames().filter((name) => name !== "Back to overview")).toEqual(["Brake pads: Green", "Tires: Green"]);
    fireEvent.click(screen.getByRole("button", { name: "Tires: Green" }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("tires");
  });

  it("ASSET-07 carries the attention indicator and the selected-part marker for the fixture system", () => {
    renderModel({ manifest: FIXTURE, parts: rowsWith({ "brake-pads": "orange" }), selectedPartId: "brake-pads" });

    const hotspot = systemButton(/^Fixture system/);
    expect(hotspot).toHaveAccessibleName("Fixture system, attention: Orange, contains the selected part: Brake pads");
    expect(hotspot).toHaveTextContent("Orange");
    expect(hotspot).toHaveTextContent("Selected part inside");
  });
});

describe("Vehicle3D hands the model what it needs to fade, hit-test and highlight", () => {
  const modelProps = () => {
    if (!model.props) throw new Error("the model was not rendered");
    return model.props;
  };

  it("VIEW-17 passes the focus state, the layout, the rows, the theme and the motion preference", () => {
    stubMatchMedia(true);
    document.documentElement.setAttribute("data-theme", "dark");

    renderModel({ selectedPartId: "coolant" });

    expect(modelProps()).toMatchObject({
      focus: { phase: "idle" },
      selectedPartId: "coolant",
      theme: "dark",
      reducedMotion: true,
      parts: PART_ROWS,
    });
    expect(modelProps().layout).toEqual(LAYOUT);
  });

  it("VIEW-20 follows the focus phase into the model, so it can fade the shell", () => {
    renderModel();

    fireEvent.click(systemButton(/^Engine bay/));
    expect(modelProps().focus).toEqual({ phase: "focusing", systemId: "engine-bay" });
    arrive("focusing", "engine-bay");
    expect(modelProps().focus).toEqual({ phase: "focused", systemId: "engine-bay" });
    escape();
    expect(modelProps().focus).toEqual({ phase: "exiting", systemId: "engine-bay" });
  });

  it("VIEW-12 reports a part clicked on the model as a selection", () => {
    const { onSelect } = renderModel();

    act(() => (modelProps().onSelect as (partId: PartId) => void)("tires"));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("tires");
  });
});

describe("Vehicle3D overview framing", () => {
  /** A model whose scene is a real box, so the container can measure it. */
  function glbWithScene(size: [number, number, number], y: number) {
    const scene = new Group();
    scene.add(new Mesh(new BoxGeometry(...size)).translateY(y));
    return { status: "ready", gltfs: Object.fromEntries(URLS.map((url) => [url, url === URLS[0] ? ({ scene } as unknown as GLTF) : ({} as GLTF)])) } as const;
  }

  it("VIEW-45 hands the camera the measured box of the loaded shell, down to the ground", () => {
    vi.mocked(useVehicleAssets).mockReturnValue(glbWithScene([5, 1, 2], 1));

    renderModel();

    expect(rigProps().frameBox).toEqual({ min: [-2.5, 0, -1], max: [2.5, 1.5, 1] });
  });

  it("VIEW-45 hands the camera no box while the model is still loading or when it cannot be measured", () => {
    vi.mocked(useVehicleAssets).mockReturnValue({ status: "loading" });
    const { unmount } = renderModel();
    expect(rigProps().frameBox).toBeNull();
    unmount();

    vi.mocked(useVehicleAssets).mockReturnValue(ready);
    renderModel();
    expect(rigProps().frameBox).toBeNull();
  });
});

describe("Vehicle3D screen-reader announcement", () => {
  /** The polite live region the container keeps for the drill-down. It has no role of its own, so it never competes with the loading status. */
  const announcement = () => stage().querySelector('[aria-live="polite"]');

  it("VIEW-30 is silent in the overview", () => {
    renderModel();

    expect(announcement()).toBeInTheDocument();
    expect(announcement()).toBeEmptyDOMElement();
    expect(announcement()).not.toHaveAttribute("role");
  });

  it("VIEW-30 tells a screen reader which system opened, how many parts it offers and how to leave", () => {
    renderModel();

    fireEvent.click(systemButton(/^Engine bay/));

    expect(announcement()).toHaveTextContent(
      "Engine bay opened: 6 parts can be selected. Press Escape or use the Back to overview button to return.",
    );
  });

  it("VIEW-30 names the wheels with its own part count", () => {
    renderModel();

    fireEvent.click(systemButton(/^Wheels and brakes/));

    expect(announcement()).toHaveTextContent("Wheels and brakes opened: 2 parts can be selected.");
  });

  it("VIEW-30 announces the return to the overview and keeps saying so until the next system opens", () => {
    renderModel();
    enterEngineBay();

    escape();
    expect(announcement()).toHaveTextContent("Back to the overview.");
    arrive("exiting", "engine-bay");

    expect(phase()).toBe("idle");
    expect(announcement()).toHaveTextContent("Back to the overview.");
  });

  it("VIEW-30 starts silent again when the model changes under an open system", () => {
    const { rerender, element } = renderModel();
    enterEngineBay();
    expect(announcement()).not.toBeEmptyDOMElement();

    vi.mocked(useVehicleAssets).mockReturnValue({ status: "error" });
    rerender(element(null));

    expect(phase()).toBe("idle");
    expect(announcement()).toBeEmptyDOMElement();
  });
});

describe("Vehicle3D hotspot names in every state", () => {
  const STATUS_WORDS = /Green|Yellow|Orange|Red/;

  it("VIEW-42 gives every hotspot a name with its status text, in the overview, in a system and on the primitive model", () => {
    const names = () => within(stage()).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent ?? "");
    const view = renderModel({ parts: rowsWith({ "engine-oil": "red", battery: "yellow" }) });

    // overview: a system hotspot names its attention state, a loose part its own status
    expect(names().every((name) => name.length > 0)).toBe(true);
    expect(names()).toEqual(["Engine bay, attention: Red", "Wheels and brakes"]);

    fireEvent.click(systemButton(/^Engine bay/));
    arrive("focusing", "engine-bay");
    for (const name of names().filter((entry) => entry !== "Back to overview")) expect(name).toMatch(STATUS_WORDS);
    expect(names()).toContain("Engine oil: Red");
    view.unmount();

    vi.mocked(useVehicleAssets).mockReturnValue({ status: "error" });
    renderModel();
    for (const name of names()) expect(name).toMatch(STATUS_WORDS);
  });
});
