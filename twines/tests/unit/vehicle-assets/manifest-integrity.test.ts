import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ASSEMBLY_BYTE_BUDGET, ALLOWED_EXTENSIONS, SHELL_BYTE_BUDGET, TRIANGLE_BUDGET } from "@/components/vehicle-health/assets/budgets";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { resolveShell } from "@/components/vehicle-health/assets/resolve-shell";
import { MAINTENANCE_CATALOG } from "@/domain/part-health/catalog";
import type { AssemblyAsset, SystemDefinition, VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import { SEED_VEHICLES } from "../../../prisma/seed-data";
import { COROLLA_PLACEMENTS, shell } from "../../support/asset-fixtures";
import { hotspotSeparationProblems, partMappingProblems, placementProblems, presetProblems, systemProblems } from "../../support/manifest-integrity";

const PRESETS_DIR = fileURLToPath(new URL("../../../tools/blender/presets/", import.meta.url));
const MODELS_DIR = fileURLToPath(new URL("../../../public/models/", import.meta.url));
const BODY_TYPES = ["sedan", "hatchback", "suv", "pickup"] as const;
const PRESET_IDS = readdirSync(PRESETS_DIR)
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.replace(/\.json$/, ""));

const ENGINE_BAY = MANIFEST.assemblies.find((assembly) => assembly.id === "engine-bay") as AssemblyAsset;
const WHEEL_BRAKE = MANIFEST.assemblies.find((assembly) => assembly.id === "wheel-brake") as AssemblyAsset;

const SYSTEMS: readonly SystemDefinition[] = [
  { id: "engine-bay", label: "Engine bay", partIds: Object.keys(ENGINE_BAY.parts) as SystemDefinition["partIds"], assembly: "engine-bay", focusInstance: 0, focusAnchor: [0, 0, 0] },
  { id: "wheels", label: "Wheels and brakes", partIds: ["tires", "brake-pads"], assembly: "wheel-brake", focusInstance: 0, focusAnchor: [0, 0, 0] },
];
const COROLLA_SHELL = shell("sedan-corolla", { kind: "specific", make: "Toyota", model: "Corolla", bodyType: "sedan" }, COROLLA_PLACEMENTS);

/** A complete manifest: the real assemblies, the two planned systems and the Corolla shell with its preset placements. */
const GOOD: VehicleAssetManifest = { shells: [COROLLA_SHELL], assemblies: MANIFEST.assemblies, systems: SYSTEMS };

const withParts = (assembly: AssemblyAsset, parts: AssemblyAsset["parts"]): AssemblyAsset => ({ ...assembly, parts });
const omit = <T extends object>(source: T, key: keyof T): Partial<T> => Object.fromEntries(Object.entries(source).filter(([name]) => name !== key)) as Partial<T>;

describe("production manifest shells", () => {
  it("ASSET-01 declares 8 shells", () => {
    expect(MANIFEST.shells).toHaveLength(8);
    expect(MANIFEST.shells.map((entry) => entry.id).sort()).toEqual(
      ["hatchback-fit", "hatchback-generic", "pickup-generic", "pickup-hilux", "sedan-corolla", "sedan-generic", "suv-generic", "suv-tucson"],
    );
  });

  it.each(BODY_TYPES)("ASSET-01 gives the %s body type exactly one specific shell and exactly one generic shell", (bodyType) => {
    const ofType = MANIFEST.shells.filter((entry) => entry.match.bodyType === bodyType);

    expect(ofType.filter((entry) => entry.match.kind === "specific")).toHaveLength(1);
    expect(ofType.filter((entry) => entry.match.kind === "generic")).toHaveLength(1);
  });

  it("ASSET-01 makes the specific shells the Corolla, the Fit, the Tucson and the Hilux", () => {
    const specific = MANIFEST.shells.flatMap((entry) => (entry.match.kind === "specific" ? [`${entry.match.make} ${entry.match.model}`] : []));

    expect(specific.sort()).toEqual(["Honda Fit", "Hyundai Tucson", "Toyota Corolla", "Toyota Hilux"]);
  });

  it.each([
    ["TWN-GRN", "sedan-corolla"],
    ["TWN-YLW", "hatchback-fit"],
    ["TWN-ORG", "suv-tucson"],
    ["TWN-RED", "pickup-hilux"],
    ["TWN-OVR", "sedan-generic"],
    ["TWN-OTH", "hatchback-generic"],
  ])("ASSET-10 ASSET-11 resolves the seeded vehicle %s to the shell %s", (plate, shellId) => {
    const vehicle = SEED_VEHICLES.find((entry) => entry.plate === plate);
    if (!vehicle) throw new Error(`seed vehicle ${plate} not found`);

    expect(resolveShell(MANIFEST, vehicle)?.id).toBe(shellId);
  });

  it("ASSET-35 gives each of the 8 shells exactly one preset and leaves no preset without a shell", () => {
    expect(PRESET_IDS.slice().sort()).toEqual(MANIFEST.shells.map((entry) => entry.id).sort());
    expect(presetProblems(MANIFEST, PRESET_IDS, true)).toEqual([]);
  });

  it("ASSET-06 names a file in the served models folder for every shell and assembly, and each shell file is named after its id", () => {
    for (const entry of MANIFEST.shells) {
      expect(entry.file).toBe(`/models/${entry.id}.glb`);
      expect(existsSync(`${MODELS_DIR}${entry.file.replace("/models/", "")}`), entry.file).toBe(true);
    }
    for (const assembly of MANIFEST.assemblies) {
      if (assembly.source.kind === "glb") expect(existsSync(`${MODELS_DIR}${assembly.source.file.replace("/models/", "")}`), assembly.source.file).toBe(true);
    }
  });
});

describe("production manifest", () => {
  it("ASSET-02 maps each of the 8 catalog parts to exactly one node and none outside the catalog", () => {
    expect(partMappingProblems(MANIFEST)).toEqual([]);
  });

  it("ASSET-03 declares systems that reference only catalog parts of their own assembly", () => {
    expect(systemProblems(MANIFEST)).toEqual([]);
  });

  it("ASSET-04 lists the initial systems: the engine bay holds the 6 engine parts and the wheels hold the tires and the brake pads", () => {
    expect(MANIFEST.systems.map((system) => system.id)).toEqual(["engine-bay", "wheels"]);
    const byId = (id: string) => MANIFEST.systems.find((system) => system.id === id);

    expect([...(byId("engine-bay")?.partIds ?? [])].sort()).toEqual(["air-filter", "battery", "coolant", "engine-oil", "oil-filter", "spark-plugs"]);
    expect([...(byId("wheels")?.partIds ?? [])].sort()).toEqual(["brake-pads", "tires"]);
    expect(byId("engine-bay")).toMatchObject({ label: "Engine bay", assembly: "engine-bay", focusInstance: 0 });
    expect(byId("wheels")).toMatchObject({ label: "Wheels and brakes", assembly: "wheel-brake", focusInstance: 0 });
  });

  it("ASSET-03 puts every catalog part in exactly one production system, so no part is loose", () => {
    const owners = MANIFEST.systems.flatMap((system) => system.partIds);

    expect([...owners].sort()).toEqual(MAINTENANCE_CATALOG.map((part) => part.id).sort());
  });

  it("ASSET-04 anchors each system's hotspot inside its assembly bounds, so it sits on the assembly it opens", () => {
    for (const system of MANIFEST.systems) {
      const assembly = MANIFEST.assemblies.find((candidate) => candidate.id === system.assembly) as AssemblyAsset;
      system.focusAnchor.forEach((value, axis) => {
        expect(value).toBeGreaterThanOrEqual(assembly.bounds.min[axis] as number);
        expect(value).toBeLessThanOrEqual(assembly.bounds.max[axis] as number);
      });
    }
  });

  it("keeps the hotspots of the parts of one assembly at least 15 cm apart, so each part can be clicked with the mouse", () => {
    expect(hotspotSeparationProblems(MANIFEST)).toEqual([]);
  });

  it("ASSET-05 gives every shell a valid placement for every assembly (vacuous until the first shell lands)", () => {
    expect(placementProblems(MANIFEST)).toEqual([]);
  });

  it("ASSET-35 gives every shell exactly one preset (the preset-to-shell direction is enforced from the first shell on)", () => {
    expect(presetProblems(MANIFEST, PRESET_IDS, MANIFEST.shells.length > 0)).toEqual([]);
  });

  it("ASSET-02 names every part node as part-<partId> and every assembly root as asm-<assemblyId>", () => {
    for (const assembly of MANIFEST.assemblies) {
      expect(assembly.root).toBe(`asm-${assembly.id}`);
      for (const [partId, entry] of Object.entries(assembly.parts)) expect(entry?.node).toBe(`part-${partId}`);
    }
  });

  it("ASSET-06 points each assembly at the model file named after it", () => {
    for (const assembly of MANIFEST.assemblies) expect(assembly.source).toEqual({ kind: "glb", file: `/models/${assembly.id}.glb` });
  });
});

describe("a complete fixture manifest", () => {
  it.each([
    ["ASSET-02", partMappingProblems],
    ["ASSET-03", systemProblems],
    ["ASSET-05", placementProblems],
    ["ASSET-35", (manifest: VehicleAssetManifest) => presetProblems(manifest, manifest.shells.map((entry) => entry.id))],
  ] as const)("%s passes", (_id, rule) => {
    expect(rule(GOOD)).toEqual([]);
  });
});

describe("ASSET-02 part mapping", () => {
  it("reports a part that no assembly maps", () => {
    const problems = partMappingProblems({ ...GOOD, assemblies: [ENGINE_BAY, withParts(WHEEL_BRAKE, omit(WHEEL_BRAKE.parts, "tires"))] });

    expect(problems).toEqual(["part tires is mapped 0 times (never), expected once"]);
  });

  it("reports a part mapped by two assemblies", () => {
    const problems = partMappingProblems({ ...GOOD, assemblies: [ENGINE_BAY, withParts(WHEEL_BRAKE, { ...WHEEL_BRAKE.parts, battery: ENGINE_BAY.parts.battery })] });

    expect(problems).toEqual(["part battery is mapped 2 times (engine-bay, wheel-brake), expected once"]);
  });

  it("reports a node that maps outside the catalog", () => {
    const parts = { ...WHEEL_BRAKE.parts, "cabin-filter": { node: "part-cabin-filter", anchor: [0, 0, 0] } } as unknown as AssemblyAsset["parts"];

    const problems = partMappingProblems({ ...GOOD, assemblies: [ENGINE_BAY, withParts(WHEEL_BRAKE, parts)] });

    expect(problems).toEqual(['assembly wheel-brake maps "cabin-filter", which is not a catalog part']);
  });

  it("reports one node name used for two parts", () => {
    const parts = { ...WHEEL_BRAKE.parts, "brake-pads": { node: "part-tires", anchor: [0, 0, 0] } } as AssemblyAsset["parts"];

    const problems = partMappingProblems({ ...GOOD, assemblies: [ENGINE_BAY, withParts(WHEEL_BRAKE, parts)] });

    expect(problems).toEqual(["node part-tires maps more than one part (tires, brake-pads)"]);
  });
});

describe("ASSET-03 systems", () => {
  const system = (patch: Partial<SystemDefinition>): VehicleAssetManifest => ({ ...GOOD, systems: [{ ...SYSTEMS[1], ...patch }] });

  it("reports a member that is not a catalog part", () => {
    expect(systemProblems(system({ partIds: ["tires", "wipers" as never] }))).toContain('system wheels lists "wipers", which is not a catalog part');
  });

  it("reports a member that its assembly does not map", () => {
    expect(systemProblems(system({ partIds: ["tires", "battery"] }))).toEqual(["system wheels lists battery, which assembly wheel-brake does not map"]);
  });

  it("reports a part that belongs to two systems", () => {
    const manifest = { ...GOOD, systems: [SYSTEMS[1], { ...SYSTEMS[1], id: "wheels-copy" }] };

    expect(systemProblems(manifest)).toEqual(["part tires belongs to more than one system (wheels, wheels-copy)", "part brake-pads belongs to more than one system (wheels, wheels-copy)"]);
  });

  it("reports a system without an existing assembly, a label or a focus anchor", () => {
    const problems = systemProblems(system({ assembly: "missing", label: "  ", focusAnchor: [0, Number.NaN, 0] }));

    expect(problems).toContain('system wheels declares assembly "missing", which is not in the manifest');
    expect(problems).toContain("system wheels has no label");
    expect(problems).toContain("system wheels has no valid focus anchor");
  });
});

describe("hotspot separation", () => {
  it("reports two parts whose hotspots nearly coincide, naming both and the distance", () => {
    const crowded = withParts(ENGINE_BAY, { ...ENGINE_BAY.parts, "engine-oil": { node: "part-engine-oil", anchor: [0.02, 0.25, 0.0] } });

    expect(hotspotSeparationProblems({ ...GOOD, assemblies: [crowded, WHEEL_BRAKE] })).toEqual([
      'assembly engine-bay: parts "engine-oil" and "spark-plugs" have anchors 0.02 m apart; their hotspots need at least 0.15 m so each can be clicked',
    ]);
  });
});

describe("ASSET-05 placements", () => {
  it("reports a shell without a placement for an assembly", () => {
    const problems = placementProblems({ ...GOOD, shells: [{ ...COROLLA_SHELL, placements: omit(COROLLA_PLACEMENTS, "wheel-brake") as typeof COROLLA_PLACEMENTS }], systems: [SYSTEMS[0]] });

    expect(problems).toEqual(["shell sedan-corolla has no placement for assembly wheel-brake"]);
  });

  it("reports a transform that is not made of finite 3-vectors", () => {
    const broken = { ...COROLLA_PLACEMENTS, "engine-bay": [{ position: [0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }] } as never;

    const problems = placementProblems({ ...GOOD, shells: [{ ...COROLLA_SHELL, placements: broken }], systems: [] });

    expect(problems).toEqual(["shell sedan-corolla placement engine-bay[0] is not made of finite 3-vectors"]);
  });

  it("reports a focusInstance at or beyond the placement count, and a negative one", () => {
    const problems = placementProblems({ ...GOOD, systems: [{ ...SYSTEMS[0], focusInstance: 1 }, { ...SYSTEMS[1], focusInstance: 4 }, { ...SYSTEMS[1], id: "w2", focusInstance: -1 }] });

    expect(problems).toEqual([
      "system engine-bay focusInstance 1 is outside shell sedan-corolla's 1 placements",
      "system wheels focusInstance 4 is outside shell sedan-corolla's 4 placements",
      "system w2 focusInstance -1 is outside shell sedan-corolla's 4 placements",
    ]);
  });

  it("does not require a placement for an assembly that maps no part", () => {
    const empty: AssemblyAsset = { ...ENGINE_BAY, id: "unused", parts: {} };

    expect(placementProblems({ ...GOOD, assemblies: [...GOOD.assemblies, empty] })).toEqual([]);
  });
});

describe("ASSET-35 presets", () => {
  it("reports a shell without a preset file", () => {
    const manifest = { ...GOOD, shells: [COROLLA_SHELL, shell("sedan-wagon", { kind: "generic", bodyType: "sedan" }, COROLLA_PLACEMENTS)] };

    expect(presetProblems(manifest, PRESET_IDS, false)).toEqual(["shell sedan-wagon has 0 presets, expected exactly one"]);
  });

  it("reports two presets for one shell", () => {
    expect(presetProblems(GOOD, ["sedan-corolla", "sedan-corolla"])).toEqual(["shell sedan-corolla has 2 presets, expected exactly one"]);
  });

  it("reports a preset for a shell that is not in the manifest, unless orphans are not enforced yet", () => {
    expect(presetProblems(GOOD, ["sedan-corolla", "suv-tucson"])).toEqual(["preset suv-tucson has no shell in the manifest"]);
    expect(presetProblems(GOOD, ["sedan-corolla", "suv-tucson"], false)).toEqual([]);
  });
});

describe("asset budgets", () => {
  it("ASSET-24 to ASSET-28 fix the limits of the contract: 100,000 triangles, 2.5 MB per shell, 1 MB per assembly (decimal)", () => {
    expect(TRIANGLE_BUDGET).toBe(100_000);
    expect(SHELL_BYTE_BUDGET).toBe(2_500_000);
    expect(ASSEMBLY_BYTE_BUDGET).toBe(1_000_000);
  });

  it("ASSET-28 allows only meshopt, quantization, emissive strength and texture extensions, never Draco", () => {
    expect([...ALLOWED_EXTENSIONS]).toEqual([
      "EXT_meshopt_compression",
      "KHR_mesh_quantization",
      "KHR_materials_emissive_strength",
      "KHR_texture_transform",
      "EXT_texture_webp",
    ]);
    expect(ALLOWED_EXTENSIONS).not.toContain("KHR_draco_mesh_compression");
  });
});
