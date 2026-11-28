import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Vehicle3D } from "@/components/vehicle-health/Vehicle3D";
import { VehicleHealthView } from "@/components/vehicle-health/VehicleHealthView";
import { useVehicleAssets } from "@/components/vehicle-health/three/useVehicleAssets";
import type { VehicleVisualProps } from "@/components/vehicle-health/vehicle-visual";
import { useWebGLSupport } from "@/components/vehicle-health/useWebGLSupport";
import { PART_ROWS } from "./fixtures";
import { stubMatchMedia } from "./match-media";
import { rig } from "./r3f-doubles";

vi.mock("@/components/vehicle-health/useWebGLSupport", () => ({ useWebGLSupport: vi.fn() }));

// The cases at the end render the real 3D container, with the WebGL pieces replaced by plain elements.
vi.mock("@react-three/fiber", async () => (await import("./r3f-doubles")).fiberModule);
vi.mock("@react-three/drei", async () => (await import("./r3f-doubles")).dreiModule);
vi.mock("@/components/vehicle-health/three/CameraRig", async () => (await import("./r3f-doubles")).cameraRigModule);
vi.mock("@/components/vehicle-health/three/GlbVehicle", async () => (await import("./r3f-doubles")).glbVehicleModule);
vi.mock("@/components/vehicle-health/three/SceneLighting", async () => (await import("./r3f-doubles")).sceneLightingModule);
vi.mock("@/components/vehicle-health/VehicleScene", async () => (await import("./r3f-doubles")).vehicleSceneModule);
vi.mock("@/components/vehicle-health/three/useVehicleAssets", () => ({ useVehicleAssets: vi.fn() }));

const MODEL_URLS = ["/models/sedan-corolla.glb", "/models/engine-bay.glb", "/models/wheel-brake.glb"];

const VEHICLE = { plate: "ABC-123", make: "Toyota", model: "Corolla", year: 2020, currentMileageKm: 45250, bodyType: "pickup" as const };
const NEXT = { date: "2026-12-09", overdue: false, parts: ["engine-oil" as const], estimatedMileageKm: 46800 };

function renderView(props: Partial<Parameters<typeof VehicleHealthView>[0]> = {}) {
  return render(
    <VehicleHealthView vehicle={VEHICLE} overallStatus="orange" nextMaintenance={NEXT} parts={PART_ROWS} canMarkServiced={false} {...props} />,
  );
}

function selectedPanel() {
  return screen.getByRole("region", { name: "Part details" });
}

beforeEach(() => {
  vi.mocked(useWebGLSupport).mockReturnValue(false);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("VehicleHealthView", () => {
  it("VIEW-01 renders the summary with the generic-intervals notice", () => {
    renderView();

    expect(screen.getByRole("heading", { name: "ABC-123" })).toBeInTheDocument();
    expect(screen.getByText("Toyota Corolla 2020")).toBeInTheDocument();
    expect(screen.getByText("2026-12-09")).toBeInTheDocument();
    expect(screen.getByText(/generic estimates, not manufacturer data/)).toBeInTheDocument();
  });

  it("VIEW-02 renders all 8 parts in the list", () => {
    renderView();

    expect(within(screen.getByRole("list", { name: "Vehicle parts" })).getAllByRole("listitem")).toHaveLength(8);
  });

  it("VIEW-06 shows the 2D diagram with 8 zones and no errors when WebGL is unavailable", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    renderView();

    const diagram = screen.getByRole("group", { name: "Vehicle diagram" });
    expect(within(diagram).getAllByRole("button")).toHaveLength(8);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("VIEW-06 uses the 2D diagram while WebGL support is still unknown", () => {
    vi.mocked(useWebGLSupport).mockReturnValue(null);
    renderView();

    expect(screen.getByRole("group", { name: "Vehicle diagram" })).toBeInTheDocument();
  });

  it("uses the 2D diagram when WebGL is available but no 3D component is provided yet", () => {
    vi.mocked(useWebGLSupport).mockReturnValue(true);
    renderView();

    expect(screen.getByRole("group", { name: "Vehicle diagram" })).toBeInTheDocument();
  });

  it("renders the provided 3D component instead of the 2D diagram when WebGL is available", () => {
    vi.mocked(useWebGLSupport).mockReturnValue(true);
    const Vehicle3D = vi.fn(({ bodyType, onSelect }: VehicleVisualProps) => (
      <button type="button" onClick={() => onSelect("coolant")}>
        3D {bodyType}
      </button>
    ));
    renderView({ Vehicle3D });

    expect(screen.queryByRole("group", { name: "Vehicle diagram" })).not.toBeInTheDocument();
    expect(Vehicle3D.mock.calls[0][0]).toMatchObject({ bodyType: "pickup", selectedPartId: null });
    expect(Vehicle3D.mock.calls[0][0].parts).toHaveLength(8);

    fireEvent.click(screen.getByRole("button", { name: "3D pickup" }));

    expect(selectedPanel()).toHaveTextContent("Coolant");
  });

  it("VIEW-03 passes the make and model with the body type to the visual, so the viewer can resolve a shell", () => {
    vi.mocked(useWebGLSupport).mockReturnValue(true);
    const Vehicle3D = vi.fn((props: VehicleVisualProps) => <p>3D model for {props.model}</p>);
    renderView({ Vehicle3D });

    expect(Vehicle3D.mock.calls[0][0]).toMatchObject({ make: "Toyota", model: "Corolla", bodyType: "pickup" });
  });

  it("VIEW-05 keeps list selection working with the container: the list highlights, the visual receives the selection and nothing else moves", () => {
    vi.mocked(useWebGLSupport).mockReturnValue(true);
    const Vehicle3D = vi.fn(({ selectedPartId }: VehicleVisualProps) => <p>3D selected: {selectedPartId ?? "none"}</p>);
    renderView({ Vehicle3D });
    expect(screen.getByText("3D selected: none")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Brake pads" }));

    expect(selectedPanel()).toHaveTextContent("Brake pads");
    expect(screen.getByRole("button", { name: "Brake pads" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("3D selected: brake-pads")).toBeInTheDocument();
  });

  it("shows the 2D diagram instead of the 3D component when WebGL is unavailable", () => {
    const Vehicle3D = vi.fn(() => <p>3D model</p>);
    renderView({ Vehicle3D });

    expect(screen.queryByText("3D model")).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Vehicle diagram" })).toBeInTheDocument();
  });

  it("starts with no part selected", () => {
    renderView();

    expect(selectedPanel()).toHaveTextContent("Select a part to see its details.");
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("VIEW-05 keeps the list, the panel and the diagram zone in sync when selecting from the list", () => {
    renderView();

    fireEvent.click(screen.getByRole("button", { name: "Brake pads" }));
    expect(selectedPanel()).toHaveTextContent("Brake pads");
    expect(screen.getByRole("button", { name: "Brake pads: Green" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Engine oil" }));
    expect(selectedPanel()).toHaveTextContent("Engine oil");
    expect(selectedPanel()).toHaveTextContent("Red");
    expect(screen.getByRole("button", { name: "Engine oil: Red" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Brake pads: Green" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Engine oil" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Brake pads" })).toHaveAttribute("aria-pressed", "false");
  });

  it("VIEW-05 keeps everything in sync when selecting from the diagram", () => {
    renderView();

    fireEvent.click(screen.getByRole("button", { name: "Battery: Yellow" }));

    expect(selectedPanel()).toHaveTextContent("Battery");
    expect(selectedPanel()).toHaveTextContent("Time-based");
    expect(screen.getByRole("button", { name: "Battery" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(2);
  });

  it("VIEW-08 offers Mark as serviced to a technician, prefilled with the vehicle's mileage, and reports the selected part", async () => {
    const onMarkServiced = vi.fn().mockResolvedValue(null);
    renderView({ canMarkServiced: true, onMarkServiced });

    fireEvent.click(screen.getByRole("button", { name: "Engine oil" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark as serviced" }));
    expect(screen.getByLabelText("Current mileage (km)")).toHaveValue(45250);
    fireEvent.click(screen.getByRole("button", { name: "Confirm service" }));

    await waitFor(() => expect(onMarkServiced).toHaveBeenCalledExactlyOnceWith("engine-oil", 45250));
  });

  it("VIEW-09 never shows Mark as serviced to an owner", () => {
    renderView({ canMarkServiced: false });

    fireEvent.click(screen.getByRole("button", { name: "Engine oil" }));

    expect(screen.queryByRole("button", { name: "Mark as serviced" })).not.toBeInTheDocument();
  });
});

describe("VehicleHealthView with the 3D container and its systems", () => {
  const SEDAN = { ...VEHICLE, bodyType: "sedan" as const };

  function renderWith3D() {
    vi.mocked(useWebGLSupport).mockReturnValue(true);
    vi.mocked(useVehicleAssets).mockReturnValue({ status: "ready", gltfs: Object.fromEntries(MODEL_URLS.map((url) => [url, {} as GLTF])) });
    return renderView({ vehicle: SEDAN, Vehicle3D });
  }

  const stage = () => screen.getByRole("group", { name: "Vehicle 3D model" });
  const phase = () => stage().getAttribute("data-focus-phase");
  const listItems = () => within(screen.getByRole("list", { name: "Vehicle parts" })).getAllByRole("listitem");
  /** What the list says about each part, so two states can be compared. */
  const listText = () => listItems().map((item) => item.textContent);
  const marked = (name: RegExp) => screen.getByRole("button", { name });

  function enter(label: RegExp, systemId: string) {
    fireEvent.click(screen.getByRole("button", { name: label }));
    act(() => rig.props?.onTransitionEnd("focusing", systemId));
  }

  beforeEach(() => {
    rig.props = null;
    stubMatchMedia(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("VIEW-05 list selection never changes the focus phase or opens a system, and the system hotspot shows the marker", () => {
    renderWith3D();

    fireEvent.click(screen.getByRole("button", { name: "Engine oil" }));

    expect(phase()).toBe("idle");
    expect(screen.queryByRole("button", { name: "Back to overview" })).not.toBeInTheDocument();
    expect(marked(/^Engine bay/)).toHaveAccessibleName("Engine bay, attention: Red, contains the selected part: Engine oil");
    expect(marked(/^Engine bay/)).toHaveTextContent("Selected part inside");
    expect(marked(/^Wheels and brakes/)).not.toHaveTextContent("Selected part inside");
    expect(selectedPanel()).toHaveTextContent("Engine oil");
  });

  it("VIEW-11 list selection highlights the part in the focused system without changing the focus", () => {
    renderWith3D();
    enter(/^Engine bay/, "engine-bay");

    fireEvent.click(screen.getByRole("button", { name: "Battery" }));

    expect(phase()).toBe("focused");
    expect(screen.getByRole("button", { name: "Battery: Yellow" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Engine oil: Red" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText("Selected part inside")).not.toBeInTheDocument();
  });

  it("VIEW-12 clicking a part in a focused system updates the list and the panel", () => {
    renderWith3D();
    enter(/^Engine bay/, "engine-bay");

    fireEvent.click(screen.getByRole("button", { name: "Coolant: Green" }));

    expect(screen.getByRole("button", { name: "Coolant" })).toHaveAttribute("aria-pressed", "true");
    expect(selectedPanel()).toHaveTextContent("Coolant");
    expect(phase()).toBe("focused");
  });

  it("VIEW-43 keeps the list complete, with the same text status, in the overview, in a focused system and back in the overview", () => {
    renderWith3D();
    const overview = listText();
    expect(overview).toHaveLength(8);
    expect(overview.join(" ")).toContain("Red");

    enter(/^Wheels and brakes/, "wheels");
    expect(phase()).toBe("focused");
    expect(listText()).toEqual(overview);

    fireEvent.click(screen.getByRole("button", { name: "Tires" }));
    const selected = listText();
    expect(selected).toHaveLength(8);
    expect(screen.getByRole("button", { name: "Tires" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(document.body, { key: "Escape" });
    act(() => rig.props?.onTransitionEnd("exiting", "wheels"));
    expect(phase()).toBe("idle");
    expect(listText()).toEqual(selected);
    expect(screen.getByRole("button", { name: "Tires" })).toHaveAttribute("aria-pressed", "true");
  });
});
