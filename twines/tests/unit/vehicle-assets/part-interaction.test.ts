import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { buildSceneLayout } from "@/components/vehicle-health/assets/scene-layout";
import type { AssemblyAsset, ShellAsset } from "@/components/vehicle-health/assets/types";
import { STATUS_COLOR } from "@/components/vehicle-health/status-colors";
import { TINT_INTENSITY, interactivePartIds, partIdOfObject, tintParts } from "@/components/vehicle-health/three/part-interaction";
import { isolatePartMaterials } from "@/components/vehicle-health/three/vehicle-objects";

const SHELL = MANIFEST.shells[0] as ShellAsset;
const ENGINE = MANIFEST.assemblies.find((assembly) => assembly.id === "engine-bay") as AssemblyAsset;
const WHEEL = MANIFEST.assemblies.find((assembly) => assembly.id === "wheel-brake") as AssemblyAsset;
const LAYOUT = buildSceneLayout(MANIFEST, SHELL);
const LOOSE_LAYOUT = buildSceneLayout({ ...MANIFEST, systems: [] }, SHELL);

describe("interactivePartIds", () => {
  it("VIEW-22 is the parts of the focused system while one is open, and no other", () => {
    expect([...interactivePartIds(LAYOUT, "engine-bay")].sort()).toEqual(["air-filter", "battery", "coolant", "engine-oil", "oil-filter", "spark-plugs"]);
    expect([...interactivePartIds(LAYOUT, "wheels")].sort()).toEqual(["brake-pads", "tires"]);
  });

  it("VIEW-41 is empty in the overview when every part is inside a closed system", () => {
    expect(interactivePartIds(LAYOUT, null).size).toBe(0);
  });

  it("VIEW-10 is every loose part in the overview", () => {
    expect(interactivePartIds(LOOSE_LAYOUT, null).size).toBe(8);
    expect(interactivePartIds(LOOSE_LAYOUT, "engine-bay").size).toBe(0);
  });
});

/** An assembly instance shaped like the real one: a root group holding one mesh per part, plus a detail mesh. */
function makeInstance(assembly: AssemblyAsset) {
  const root = new Group();
  root.name = assembly.root;
  const parts = Object.values(assembly.parts).map((entry) => {
    const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    mesh.name = entry!.node;
    root.add(mesh);
    return mesh;
  });
  const detail = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  detail.name = "detail-block";
  root.add(detail);
  return { root, parts, detail };
}

describe("partIdOfObject", () => {
  it("VIEW-22 maps the part's node name to the part", () => {
    const { parts } = makeInstance(ENGINE);

    expect(parts.map((mesh) => partIdOfObject(ENGINE, mesh))).toEqual(Object.keys(ENGINE.parts));
  });

  it("VIEW-22 finds the part from a mesh nested inside the part node", () => {
    const { parts } = makeInstance(ENGINE);
    const child = new Mesh(new BoxGeometry());
    child.name = "inner";
    parts[0]!.add(child);

    expect(partIdOfObject(ENGINE, child)).toBe("engine-oil");
  });

  it("VIEW-22 maps a detail node, the assembly root and nothing to no part", () => {
    const { root, detail } = makeInstance(ENGINE);

    expect(partIdOfObject(ENGINE, detail)).toBeNull();
    expect(partIdOfObject(ENGINE, root)).toBeNull();
    expect(partIdOfObject(ENGINE, null)).toBeNull();
    expect(partIdOfObject(ENGINE, undefined)).toBeNull();
  });

  it("VIEW-22 does not map a node of another assembly", () => {
    const { parts } = makeInstance(WHEEL);

    expect(partIdOfObject(ENGINE, parts[0])).toBeNull();
  });
});

describe("isolatePartMaterials and tintParts", () => {
  it("VIEW-41 gives each part its own material, so tinting one part never colors another", () => {
    const shared = new MeshStandardMaterial();
    const { root, parts } = makeInstance(ENGINE);
    for (const mesh of parts) mesh.material = shared;

    isolatePartMaterials(root, ENGINE);

    expect(new Set(parts.map((mesh) => mesh.material)).size).toBe(parts.length);
    expect(parts.every((mesh) => mesh.material !== shared)).toBe(true);
  });

  it("VIEW-41 skips a mapped part whose node is missing from the file", () => {
    const root = new Group();

    expect(() => isolatePartMaterials(root, ENGINE)).not.toThrow();
    expect(() => tintParts(root, ENGINE, () => "red", new Set(["engine-oil"]))).not.toThrow();
  });

  it("VIEW-10 tints an interactive part with its status color at a low intensity, and leaves the others as they were", () => {
    const { root, parts } = makeInstance(ENGINE);
    isolatePartMaterials(root, ENGINE);
    const statusOf = (partId: string) => (partId === "engine-oil" ? "red" : "yellow") as "red" | "yellow";

    tintParts(root, ENGINE, statusOf, new Set(["engine-oil"]));

    const oil = parts[0]!.material as MeshStandardMaterial;
    expect(oil.emissive.getHex()).toBe(new Color(STATUS_COLOR.red).getHex());
    expect(oil.emissiveIntensity).toBe(TINT_INTENSITY);
    expect(TINT_INTENSITY).toBeGreaterThan(0);
    expect(TINT_INTENSITY).toBeLessThanOrEqual(0.5);
    const other = parts[1]!.material as MeshStandardMaterial;
    expect(other.emissive.getHex()).toBe(0x000000);
    expect(other.emissiveIntensity).toBe(1);
  });

  it("VIEW-41 gives a part its original glow back once it stops being interactive", () => {
    const { root, parts } = makeInstance(ENGINE);
    (parts[0]!.material as MeshStandardMaterial).emissive.set(0x112233);
    (parts[0]!.material as MeshStandardMaterial).emissiveIntensity = 2;
    isolatePartMaterials(root, ENGINE);
    tintParts(root, ENGINE, () => "orange", new Set(["engine-oil"]));

    tintParts(root, ENGINE, () => "orange", new Set());

    const oil = parts[0]!.material as MeshStandardMaterial;
    expect(oil.emissive.getHex()).toBe(0x112233);
    expect(oil.emissiveIntensity).toBe(2);
  });

  it("VIEW-10 does not tint a part whose status is unknown", () => {
    const { root, parts } = makeInstance(ENGINE);
    isolatePartMaterials(root, ENGINE);

    tintParts(root, ENGINE, () => undefined, new Set(["engine-oil"]));

    expect((parts[0]!.material as MeshStandardMaterial).emissive.getHex()).toBe(0x000000);
  });
});
