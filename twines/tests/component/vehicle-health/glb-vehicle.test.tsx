import { cleanup, render } from "@testing-library/react";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Material, type Object3D } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import type { ShellAsset } from "@/components/vehicle-health/assets/types";
import { GlbVehicle } from "@/components/vehicle-health/three/GlbVehicle";
import { buildVehicleObjects } from "@/components/vehicle-health/three/vehicle-objects";

// The loader and the GPU are not involved: the cached files are plain three.js scenes built here,
// and the builder is wrapped in a spy so each case can see what a mount produced.
vi.mock("@/components/vehicle-health/three/vehicle-objects", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/components/vehicle-health/three/vehicle-objects")>();
  return { ...real, buildVehicleObjects: vi.fn(real.buildVehicleObjects) };
});

const SHELL = MANIFEST.shells[0] as ShellAsset;

function meshOf(name: string, material: Material): Mesh {
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), material);
  mesh.name = name;
  return mesh;
}

/** A cached file the way the loader returns it: a scene group holding the named nodes. */
function cachedFile(rootName: string, meshNames: string[], materials: Material[]): GLTF {
  const scene = new Group();
  const root = new Group();
  root.name = rootName;
  meshNames.forEach((name, index) => root.add(meshOf(name, materials[index % materials.length])));
  scene.add(root);
  return { scene } as unknown as GLTF;
}

interface Cache {
  gltfs: Record<string, GLTF>;
  /** Every material the files hold, as the cache's own objects. */
  materials: Material[];
}

function makeCache(): Cache {
  const paint = new MeshStandardMaterial({ name: "paint" });
  const glass = new MeshStandardMaterial({ name: "glass", transparent: true, opacity: 0.4 });
  const rubber = new MeshStandardMaterial({ name: "rubber" });
  return {
    // The body and the cabin share the paint material, as they do in the real file.
    gltfs: {
      "/models/sedan-corolla.glb": cachedFile("shell", ["shell-body", "shell-cabin", "shell-glass"], [paint, paint, glass]),
      "/models/engine-bay.glb": cachedFile("asm-engine-bay", ["part-engine-oil", "part-oil-filter"], [rubber]),
      "/models/wheel-brake.glb": cachedFile("asm-wheel-brake", ["part-tires", "part-brake-pads"], [rubber]),
    },
    materials: [paint, glass, rubber],
  };
}

function meshes(root: Object3D): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((node) => {
    if ((node as Mesh).isMesh) found.push(node as Mesh);
  });
  return found;
}

const materialsOf = (root: Object3D): Set<Material> => new Set(meshes(root).map((mesh) => mesh.material as Material));

afterEach(() => {
  cleanup();
  vi.mocked(buildVehicleObjects).mockClear();
  vi.restoreAllMocks();
});

describe("buildVehicleObjects", () => {
  it("clones the cached shell scene instead of using it", () => {
    const { gltfs } = makeCache();

    const { shell } = buildVehicleObjects(MANIFEST, SHELL, gltfs);

    const cached = gltfs["/models/sedan-corolla.glb"].scene;
    expect(shell).not.toBe(cached);
    expect(shell.getObjectByName("shell")).toBeDefined();
    expect(shell.getObjectByName("shell")).not.toBe(cached.getObjectByName("shell"));
    expect(meshes(shell).map((mesh) => mesh.name)).toEqual(["shell-body", "shell-cabin", "shell-glass"]);
  });

  it("clones each material once, keeping materials that were shared shared", () => {
    const { gltfs, materials } = makeCache();

    const { shell } = buildVehicleObjects(MANIFEST, SHELL, gltfs);

    const used = materialsOf(shell);
    expect(used.size).toBe(2); // paint (shared by body and cabin) and glass
    for (const material of used) expect(materials).not.toContain(material);
    const [body, cabin] = meshes(shell);
    expect(body.material).toBe(cabin.material);
    expect(body.material).toBeInstanceOf(MeshStandardMaterial);
    expect((body.material as Material).name).toBe("paint");
  });

  it("does not mutate the cache when the clone is changed", () => {
    const { gltfs, materials } = makeCache();
    const cachedScene = gltfs["/models/sedan-corolla.glb"].scene;
    const cachedMeshes = meshes(cachedScene);
    const before = cachedMeshes.map((mesh) => mesh.material);

    const { shell } = buildVehicleObjects(MANIFEST, SHELL, gltfs);
    for (const mesh of meshes(shell)) {
      const material = mesh.material as MeshStandardMaterial;
      material.opacity = 0.12;
      material.transparent = true;
      mesh.visible = false;
      mesh.raycast = () => {};
    }
    shell.position.set(9, 9, 9);

    expect(cachedMeshes.map((mesh) => mesh.material)).toEqual(before);
    expect(materials.map((material) => material.opacity)).toEqual([1, 0.4, 1]);
    expect(materials.map((material) => material.transparent)).toEqual([false, true, false]);
    expect(cachedMeshes.every((mesh) => mesh.visible)).toBe(true);
    expect(cachedScene.position.toArray()).toEqual([0, 0, 0]);
    expect(cachedScene.children).toHaveLength(1);
  });

  it("renders one assembly instance per placement transform: 1 engine bay and 4 wheel and brake", () => {
    const { gltfs } = makeCache();

    const { assemblies } = buildVehicleObjects(MANIFEST, SHELL, gltfs);

    expect(assemblies.filter(({ assemblyId }) => assemblyId === "engine-bay")).toHaveLength(1);
    expect(assemblies.filter(({ assemblyId }) => assemblyId === "wheel-brake")).toHaveLength(4);
    expect(assemblies.map(({ assemblyId, index }) => `${assemblyId}#${index}`)).toEqual([
      "engine-bay#0",
      "wheel-brake#0",
      "wheel-brake#1",
      "wheel-brake#2",
      "wheel-brake#3",
    ]);
  });

  it("places every instance with its placement transform from the shell", () => {
    const { gltfs } = makeCache();

    const { assemblies } = buildVehicleObjects(MANIFEST, SHELL, gltfs);

    for (const { assemblyId, index, object } of assemblies) {
      const { position, rotation, scale } = SHELL.placements[assemblyId][index];
      expect(object.position.toArray()).toEqual([...position]);
      expect([object.rotation.x, object.rotation.y, object.rotation.z]).toEqual([...rotation]);
      expect(object.rotation.order).toBe("XYZ");
      expect(object.scale.toArray()).toEqual([...scale]);
    }
  });

  it("gives every instance its own objects and materials, apart from the cache and from each other", () => {
    const { gltfs, materials } = makeCache();

    const { assemblies } = buildVehicleObjects(MANIFEST, SHELL, gltfs);

    const wheels = assemblies.filter(({ assemblyId }) => assemblyId === "wheel-brake");
    expect(new Set(wheels.map(({ object }) => object)).size).toBe(4);
    const cachedWheel = gltfs["/models/wheel-brake.glb"].scene;
    for (const { object } of wheels) {
      expect(object).not.toBe(cachedWheel);
      expect(object.getObjectByName("part-tires")).toBeDefined();
      for (const material of materialsOf(object)) expect(materials).not.toContain(material);
    }
    const firstWheelMaterial = [...materialsOf(wheels[0].object)][0];
    const secondWheelMaterial = [...materialsOf(wheels[1].object)][0];
    expect(firstWheelMaterial).not.toBe(secondWheelMaterial);
  });

  it("names the missing file when the cache lacks a file the manifest needs", () => {
    const { gltfs } = makeCache();
    delete gltfs["/models/engine-bay.glb"];

    expect(() => buildVehicleObjects(MANIFEST, SHELL, gltfs)).toThrow("/models/engine-bay.glb");
  });

  it("names the manifest error when the shell has no placement for an assembly", () => {
    const { gltfs } = makeCache();
    const incomplete: ShellAsset = { ...SHELL, placements: { "engine-bay": SHELL.placements["engine-bay"] } };

    expect(() => buildVehicleObjects(MANIFEST, incomplete, gltfs)).toThrow("wheel-brake");
  });

  it("skips an assembly built in code, which has no file to clone", () => {
    const { gltfs } = makeCache();
    const manifest = {
      ...MANIFEST,
      assemblies: MANIFEST.assemblies.map((assembly) =>
        assembly.id === "engine-bay" ? { ...assembly, source: { kind: "code" as const, builder: "engine-bay" } } : assembly,
      ),
    };

    const { assemblies } = buildVehicleObjects(manifest, SHELL, gltfs);

    expect(assemblies.map(({ assemblyId }) => assemblyId)).toEqual(["wheel-brake", "wheel-brake", "wheel-brake", "wheel-brake"]);
  });
});

describe("GlbVehicle", () => {
  // The R3F tags (group, primitive) are not HTML elements, so jsdom renders them as unknown
  // elements and React warns about each; the warnings are not what these cases look at.
  function renderVehicle(cache: Cache) {
    vi.spyOn(console, "error").mockImplementation(() => {});
    return render(<GlbVehicle manifest={MANIFEST} shell={SHELL} gltfs={cache.gltfs} />);
  }

  it("renders the shell and every assembly instance: 1 shell, 1 engine bay and 4 wheels", () => {
    const view = renderVehicle(makeCache());

    expect(view.container.querySelectorAll("primitive")).toHaveLength(6);
  });

  it("builds its objects once per mount, however often it renders", () => {
    const cache = makeCache();
    const view = renderVehicle(cache);

    view.rerender(<GlbVehicle manifest={MANIFEST} shell={SHELL} gltfs={cache.gltfs} />);
    view.rerender(<GlbVehicle manifest={MANIFEST} shell={SHELL} gltfs={cache.gltfs} />);

    expect(buildVehicleObjects).toHaveBeenCalledTimes(1);
  });

  it("clones again on a new mount, leaving the shared cache untouched for later navigations", () => {
    const cache = makeCache();
    const first = renderVehicle(cache);
    const firstBuild = vi.mocked(buildVehicleObjects).mock.results[0].value as ReturnType<typeof buildVehicleObjects>;
    first.unmount();

    renderVehicle(cache);
    const secondBuild = vi.mocked(buildVehicleObjects).mock.results[1].value as ReturnType<typeof buildVehicleObjects>;

    expect(buildVehicleObjects).toHaveBeenCalledTimes(2);
    expect(secondBuild.shell).not.toBe(firstBuild.shell);
    expect(materialsOf(secondBuild.shell)).not.toEqual(materialsOf(firstBuild.shell));
    for (const material of cache.materials) {
      expect(materialsOf(firstBuild.shell)).not.toContain(material);
      expect(materialsOf(secondBuild.shell)).not.toContain(material);
    }
  });
});
