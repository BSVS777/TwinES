import { describe, expect, it } from "vitest";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { FOCUS_BOX_MARGIN, buildSceneLayout } from "@/components/vehicle-health/assets/scene-layout";
import type { AssemblyAsset, SystemDefinition, VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import type { Vec3 } from "@/components/vehicle-health/models/types";
import { COROLLA_PLACEMENTS, shell, transform } from "../../support/asset-fixtures";

const COROLLA = shell("sedan-corolla", { kind: "specific", make: "Toyota", model: "Corolla", bodyType: "sedan" }, COROLLA_PLACEMENTS);

const ENGINE_SYSTEM: SystemDefinition = {
  id: "engine-bay",
  label: "Engine bay",
  partIds: ["engine-oil", "oil-filter", "air-filter", "spark-plugs", "coolant", "battery"],
  assembly: "engine-bay",
  focusInstance: 0,
  focusAnchor: [0, 0.3, 0],
};
const WHEEL_SYSTEM: SystemDefinition = {
  id: "wheels",
  label: "Wheels and brakes",
  partIds: ["tires", "brake-pads"],
  assembly: "wheel-brake",
  focusInstance: 0,
  focusAnchor: [0, 0, 0.1],
};
const FULL: VehicleAssetManifest = { ...MANIFEST, shells: [COROLLA], systems: [ENGINE_SYSTEM, WHEEL_SYSTEM] };

const near = (actual: Vec3, expected: Vec3) => expected.forEach((value, axis) => expect(actual[axis]).toBeCloseTo(value, 6));

describe("buildSceneLayout part hotspots", () => {
  it("VIEW-10 puts a part's hotspot at the assembly placement applied to the part's local anchor", () => {
    const { parts } = buildSceneLayout(FULL, COROLLA);

    // engine-bay placement [1.0, 0.55, 0] plus the local anchor of engine-oil [-0.017, 0.217, -0.008]
    near(parts["engine-oil"]!.position, [0.983, 0.767, -0.008]);
    // wheel-brake front placement [1.385, 0.32, 0.765] plus the local anchor of tires [0, 0.32, 0]
    near(parts.tires!.position, [1.385, 0.64, 0.765]);
  });

  it("VIEW-10 reports the owning system of each part", () => {
    const { parts } = buildSceneLayout(FULL, COROLLA);

    expect(parts["engine-oil"]!.systemId).toBe("engine-bay");
    expect(parts.battery!.systemId).toBe("engine-bay");
    expect(parts.tires!.systemId).toBe("wheels");
    expect(parts["brake-pads"]!.systemId).toBe("wheels");
  });

  it("VIEW-10 gives a part that belongs to no system a direct zone on instance 0", () => {
    const manifest: VehicleAssetManifest = { ...FULL, systems: [ENGINE_SYSTEM] };

    const { parts, systems } = buildSceneLayout(manifest, COROLLA);

    expect(parts.tires!.systemId).toBeNull();
    expect(parts["brake-pads"]!.systemId).toBeNull();
    near(parts.tires!.position, [1.385, 0.64, 0.765]);
    expect(systems.map((system) => system.id)).toEqual(["engine-bay"]);
  });

  it("VIEW-10 makes every part loose when the manifest has no system", () => {
    const { parts, systems } = buildSceneLayout({ ...FULL, systems: [] }, COROLLA);

    expect(systems).toEqual([]);
    expect(Object.keys(parts)).toHaveLength(8);
    for (const part of Object.values(parts)) expect(part.systemId).toBeNull();
  });

  it("uses the focus instance of the system for its members, so mirrored wheels turn the anchor around", () => {
    const manifest: VehicleAssetManifest = { ...FULL, systems: [{ ...WHEEL_SYSTEM, focusInstance: 1 }, ENGINE_SYSTEM] };

    const { parts } = buildSceneLayout(manifest, COROLLA);

    // front wheel on -Z, turned 180 degrees about Y: the local pad anchor [0.06, 0.132, -0.05] becomes [-0.06, 0.132, 0.05]
    near(parts["brake-pads"]!.position, [1.325, 0.452, -0.715]);
  });

  it("applies scale before rotation and translation", () => {
    const assembly: AssemblyAsset = { ...MANIFEST.assemblies[1], parts: { tires: { node: "part-tires", anchor: [1, 0, 0] } }, bounds: { min: [0, 0, 0], max: [1, 1, 1] } };
    const scaled = shell("scaled", { kind: "generic", bodyType: "sedan" }, { "wheel-brake": [transform([10, 0, 0], [0, Math.PI / 2, 0], [2, 2, 2])] });

    const { parts } = buildSceneLayout({ shells: [scaled], assemblies: [assembly], systems: [] }, scaled);

    // [1,0,0] scaled to [2,0,0], turned 90 degrees about Y to [0,0,-2], moved by [10,0,0]
    near(parts.tires!.position, [10, 0, -2]);
  });

  it("applies the Euler angles in XYZ order, as three.js does", () => {
    const assembly: AssemblyAsset = { ...MANIFEST.assemblies[1], parts: { tires: { node: "part-tires", anchor: [0, 1, 0] } }, bounds: { min: [0, 0, 0], max: [1, 1, 1] } };
    const turned = shell("turned", { kind: "generic", bodyType: "sedan" }, { "wheel-brake": [transform([0, 0, 0], [Math.PI / 2, Math.PI / 2, 0])] });

    const { parts } = buildSceneLayout({ shells: [turned], assemblies: [assembly], systems: [] }, turned);

    // three.js XYZ order: R = Rx * Ry * Rz, so [0,1,0] is turned by Ry (still [0,1,0]) and then by Rx (to [0,0,1])
    near(parts.tires!.position, [0, 0, 1]);
  });
});

describe("buildSceneLayout systems", () => {
  it("VIEW-19 lists each system with its label, members, anchor and focus box", () => {
    const { systems } = buildSceneLayout(FULL, COROLLA);

    const engine = systems.find((system) => system.id === "engine-bay");
    expect(engine?.label).toBe("Engine bay");
    expect(engine?.partIds).toEqual(ENGINE_SYSTEM.partIds);
    near(engine!.anchor, [1.0, 0.85, 0.0]);
  });

  it("builds the focus box from the local bounds placed on the shell plus a margin", () => {
    const engine = buildSceneLayout(FULL, COROLLA).systems.find((system) => system.id === "engine-bay")!;

    // local bounds min [-0.45, -0.23, -0.522] max [0.49, 0.25, 0.522] placed at [1.0, 0.55, 0.0]
    near(engine.focusBox.min, [0.55 - FOCUS_BOX_MARGIN, 0.32 - FOCUS_BOX_MARGIN, -0.522 - FOCUS_BOX_MARGIN]);
    near(engine.focusBox.max, [1.49 + FOCUS_BOX_MARGIN, 0.8 + FOCUS_BOX_MARGIN, 0.522 + FOCUS_BOX_MARGIN]);
  });

  it("encloses the rotated and scaled bounds in an axis-aligned box", () => {
    const assembly: AssemblyAsset = { ...MANIFEST.assemblies[1], bounds: { min: [-1, 0, -2], max: [1, 1, 2] } };
    const turned = shell("turned", { kind: "generic", bodyType: "sedan" }, { "wheel-brake": [transform([5, 0, 0], [0, Math.PI / 2, 0], [1, 3, 1])] });

    const [system] = buildSceneLayout({ shells: [turned], assemblies: [assembly], systems: [WHEEL_SYSTEM] }, turned).systems;

    // a 90 degree turn about Y swaps the x and z extents; the y extent is scaled by 3
    near(system.focusBox.min, [5 - 2 - FOCUS_BOX_MARGIN, 0 - FOCUS_BOX_MARGIN, -1 - FOCUS_BOX_MARGIN]);
    near(system.focusBox.max, [5 + 2 + FOCUS_BOX_MARGIN, 3 + FOCUS_BOX_MARGIN, 1 + FOCUS_BOX_MARGIN]);
  });

  it("focuses the placement the system names", () => {
    const manifest: VehicleAssetManifest = { ...FULL, systems: [{ ...WHEEL_SYSTEM, focusInstance: 2 }] };

    const [system] = buildSceneLayout(manifest, COROLLA).systems;

    // third placement [-1.315, 0.32, 0.765] plus the focus anchor [0, 0, 0.1]
    near(system.anchor, [-1.315, 0.32, 0.865]);
  });

  it("ASSET-07 lays out a third system from manifest data alone", () => {
    const assembly: AssemblyAsset = {
      id: "fixture-assembly",
      source: { kind: "glb", file: "/models/fixture-assembly.glb" },
      root: "asm-fixture-assembly",
      parts: { coolant: { node: "part-coolant", anchor: [0, 1, 0] }, battery: { node: "part-battery", anchor: [1, 1, 0] } },
      bounds: { min: [-1, 0, -1], max: [2, 2, 1] },
    };
    const fixtureShell = shell("fixture-shell", { kind: "generic", bodyType: "suv" }, { "fixture-assembly": [transform([0, 0, 3])] });
    const manifest: VehicleAssetManifest = {
      shells: [fixtureShell],
      assemblies: [assembly],
      systems: [{ id: "fixture-system", label: "Fixture system", partIds: ["coolant", "battery"], assembly: "fixture-assembly", focusInstance: 0, focusAnchor: [0.5, 2, 0] }],
    };

    const layout = buildSceneLayout(manifest, fixtureShell);

    expect(layout.systems.map((system) => system.id)).toEqual(["fixture-system"]);
    near(layout.systems[0].anchor, [0.5, 2, 3]);
    expect(layout.parts.coolant).toEqual({ position: [0, 1, 3], systemId: "fixture-system" });
    expect(layout.parts.battery).toEqual({ position: [1, 1, 3], systemId: "fixture-system" });
    expect(layout.parts.tires).toBeUndefined();
  });

  it("refuses a shell that has no placement for an assembly the manifest maps", () => {
    const bare = shell("bare", { kind: "generic", bodyType: "sedan" }, {});

    expect(() => buildSceneLayout({ ...FULL, shells: [bare] }, bare)).toThrow("shell bare has no placement for assembly engine-bay");
  });

  it("refuses a system that names an assembly the manifest does not have", () => {
    const manifest: VehicleAssetManifest = { ...FULL, systems: [{ ...ENGINE_SYSTEM, assembly: "missing" }] };

    expect(() => buildSceneLayout(manifest, COROLLA)).toThrow('system engine-bay declares assembly "missing", which is not in the manifest');
  });

  it("refuses a loose part whose assembly has an empty placement list", () => {
    const emptied = shell("emptied", { kind: "generic", bodyType: "sedan" }, { ...COROLLA_PLACEMENTS, "engine-bay": [] });

    expect(() => buildSceneLayout({ ...FULL, shells: [emptied], systems: [] }, emptied)).toThrow("instance 0 of engine-bay is outside shell emptied's 0 placements");
  });

  it("refuses a system whose focus instance does not exist on the shell", () => {
    const manifest: VehicleAssetManifest = { ...FULL, systems: [{ ...ENGINE_SYSTEM, focusInstance: 3 }] };

    expect(() => buildSceneLayout(manifest, COROLLA)).toThrow("system engine-bay focusInstance 3 is outside shell sedan-corolla's 1 placements");
  });
});

describe("buildSceneLayout asset URLs", () => {
  it("lists the shell first and then each GLB assembly once, for the loader", () => {
    expect(buildSceneLayout(FULL, COROLLA).assetUrls).toEqual(["/models/sedan-corolla.glb", "/models/engine-bay.glb", "/models/wheel-brake.glb"]);
  });

  it("leaves out an assembly that is built in code", () => {
    const code: AssemblyAsset = { ...MANIFEST.assemblies[0], source: { kind: "code", builder: "engine-bay" } };

    const { assetUrls } = buildSceneLayout({ ...FULL, assemblies: [code, MANIFEST.assemblies[1]] }, COROLLA);

    expect(assetUrls).toEqual(["/models/sedan-corolla.glb", "/models/wheel-brake.glb"]);
  });
});
