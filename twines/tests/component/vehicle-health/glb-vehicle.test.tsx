import type { ComponentProps, ReactNode } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial, type Material, type Object3D } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENE_LOOK, SCENE_TOKENS } from "@/components/brand/theme/scene-tokens";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { buildSceneLayout } from "@/components/vehicle-health/assets/scene-layout";
import type { ShellAsset } from "@/components/vehicle-health/assets/types";
import { GHOST_OPACITY } from "@/components/vehicle-health/drill-down/fade";
import { IDLE, type FocusState } from "@/components/vehicle-health/drill-down/focus-machine";
import { STATUS_COLOR } from "@/components/vehicle-health/status-colors";
import { GlbVehicle } from "@/components/vehicle-health/three/GlbVehicle";
import { buildVehicleObjects } from "@/components/vehicle-health/three/vehicle-objects";
import { PART_ROWS } from "./fixtures";

// useFrame keeps the latest callback so a case can run a frame by hand; a portal becomes a marked
// element that names the object it would add its children to; Outlines shows the props it got.
const frames = vi.hoisted(() => ({ run: null as ((state: unknown, delta: number) => void) | null }));

vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: (state: unknown, delta: number) => void) => {
    frames.run = callback;
  },
  createPortal: (children: ReactNode, container: { name: string }) => (
    <div data-testid="portal" data-container={container.name}>
      {children}
    </div>
  ),
}));

vi.mock("@react-three/drei", () => ({
  Outlines: ({ color, thickness }: { color: string; thickness: number }) => <div data-testid="outlines" data-color={color} data-thickness={thickness} />,
}));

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

/** The props every render needs, in the overview with nothing selected. */
function propsFor(cache: Cache): ComponentProps<typeof GlbVehicle> {
  return {
    manifest: MANIFEST,
    shell: SHELL,
    gltfs: cache.gltfs,
    layout: buildSceneLayout(MANIFEST, SHELL),
    focus: IDLE,
    parts: PART_ROWS,
    selectedPartId: null,
    theme: "light",
    reducedMotion: false,
    onSelect: () => {},
  };
}

describe("GlbVehicle", () => {
  // The R3F tags (group, primitive) are not HTML elements, so jsdom renders them as unknown
  // elements and React warns about each; the warnings are not what these cases look at.
  function renderVehicle(cache: Cache) {
    vi.spyOn(console, "error").mockImplementation(() => {});
    return render(<GlbVehicle {...propsFor(cache)} />);
  }

  it("renders the shell and every assembly instance: 1 shell, 1 engine bay and 4 wheels", () => {
    const view = renderVehicle(makeCache());

    expect(view.container.querySelectorAll("primitive")).toHaveLength(6);
  });

  it("builds its objects once per mount, however often it renders", () => {
    const cache = makeCache();
    const view = renderVehicle(cache);

    view.rerender(<GlbVehicle {...propsFor(cache)} />);
    view.rerender(<GlbVehicle {...propsFor(cache)} />);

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

describe("buildVehicleObjects part materials", () => {
  it("VIEW-41 gives each part mesh its own material, so a tint on one part never colors another", () => {
    const { gltfs, materials } = makeCache();

    const { assemblies } = buildVehicleObjects(MANIFEST, SHELL, gltfs);

    const engine = assemblies[0]?.object as Object3D;
    const oil = (engine.getObjectByName("part-engine-oil") as Mesh).material as Material;
    const filter = (engine.getObjectByName("part-oil-filter") as Mesh).material as Material;
    expect(oil).not.toBe(filter);
    expect(materials).not.toContain(oil);
    expect(materials).not.toContain(filter);
  });
});

describe("GlbVehicle drill-down", () => {
  const LAYOUT = buildSceneLayout(MANIFEST, SHELL);
  const LOOSE_MANIFEST = { ...MANIFEST, systems: [] };
  const LOOSE_LAYOUT = buildSceneLayout(LOOSE_MANIFEST, SHELL);
  const engineFocused: FocusState = { phase: "focused", systemId: "engine-bay" };
  const wheelsFocused: FocusState = { phase: "focused", systemId: "wheels" };
  const focusingEngine: FocusState = { phase: "focusing", systemId: "engine-bay" };
  const exitingEngine: FocusState = { phase: "exiting", systemId: "engine-bay" };

  type Props = ComponentProps<typeof GlbVehicle>;

  function setup(overrides: Partial<Props> = {}, cache: Cache = makeCache()) {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onSelect = vi.fn();
    const props: Props = {
      manifest: MANIFEST,
      shell: SHELL,
      gltfs: cache.gltfs,
      layout: LAYOUT,
      focus: IDLE,
      parts: PART_ROWS,
      selectedPartId: null,
      theme: "light",
      reducedMotion: false,
      onSelect,
      ...overrides,
    };
    const view = render(<GlbVehicle {...props} />);
    const built = () => vi.mocked(buildVehicleObjects).mock.results.at(-1)?.value as ReturnType<typeof buildVehicleObjects>;
    const update = (next: Partial<Props>) => view.rerender(<GlbVehicle {...props} {...next} />);
    const primitives = () => [...view.container.querySelectorAll("primitive")];
    return { view, onSelect, built, update, primitives, cache };
  }

  /** The props React gave an element: the R3F event handlers are plain props on the jsdom stand-in. */
  function propsOf(element: Element): Record<string, ((event: unknown) => void) | undefined> {
    const key = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
    return key ? (element as unknown as Record<string, Record<string, (event: unknown) => void>>)[key] : {};
  }

  const frame = (seconds = 1 / 60) => act(() => frames.run?.({}, seconds));
  const settle = (count = 200) => {
    for (let step = 0; step < count; step += 1) frame();
  };

  const shellMaterial = (built: ReturnType<typeof buildVehicleObjects>, name: string) =>
    [...materialsOf(built.shell)].find((material) => material.name === name) as MeshStandardMaterial;

  describe("fade", () => {
    it("VIEW-17 fades the shell toward the ghost opacity while a system is open, keeping the glass the more transparent", () => {
      const { built } = setup({ focus: focusingEngine });
      expect(shellMaterial(built(), "paint").opacity).toBe(1);

      frame();
      const afterOneFrame = shellMaterial(built(), "paint").opacity;
      expect(afterOneFrame).toBeLessThan(1);
      expect(afterOneFrame).toBeGreaterThan(GHOST_OPACITY);

      settle();
      expect(shellMaterial(built(), "paint").opacity).toBeCloseTo(GHOST_OPACITY, 12);
      expect(shellMaterial(built(), "glass").opacity).toBeCloseTo(0.4 * GHOST_OPACITY, 12);
      expect(shellMaterial(built(), "paint").transparent).toBe(true);
      expect(shellMaterial(built(), "paint").depthWrite).toBe(false);
    });

    it("VIEW-46 fades the shell to the dark theme's stronger ghost opacity, so it stays legible on the dark stage", () => {
      const { built, update } = setup({ focus: engineFocused, theme: "dark" });

      settle();

      expect(shellMaterial(built(), "paint").opacity).toBeCloseTo(SCENE_LOOK.dark.ghostOpacity, 12);
      expect(shellMaterial(built(), "glass").opacity).toBeCloseTo(0.4 * SCENE_LOOK.dark.ghostOpacity, 12);
      expect(shellMaterial(built(), "paint").transparent).toBe(true);
      expect(shellMaterial(built(), "paint").depthWrite).toBe(false);

      update({ theme: "light" });
      settle();

      expect(shellMaterial(built(), "paint").opacity).toBeCloseTo(SCENE_LOOK.light.ghostOpacity, 12);
    });

    it("VIEW-22 keeps the faded shell from taking a click in the dark theme as well", () => {
      const { built, update } = setup({ theme: "dark" });
      const unhittable = () => {
        let all = true;
        built().shell.traverse((node) => {
          const mesh = node as Mesh;
          if (mesh.isMesh && mesh.raycast === Mesh.prototype.raycast) all = false;
        });
        return all;
      };
      expect(unhittable()).toBe(false);

      update({ focus: engineFocused });

      expect(unhittable()).toBe(true);
    });

    it("VIEW-24 brings the shell back to opaque when the view leaves the system", () => {
      const { built, update } = setup({ focus: engineFocused });
      settle();
      expect(shellMaterial(built(), "paint").opacity).toBeCloseTo(GHOST_OPACITY, 12);

      update({ focus: exitingEngine });
      settle();

      expect(shellMaterial(built(), "paint").opacity).toBe(1);
      expect(shellMaterial(built(), "paint").transparent).toBe(false);
      expect(shellMaterial(built(), "paint").depthWrite).toBe(true);
      expect(shellMaterial(built(), "glass").opacity).toBeCloseTo(0.4, 12);
    });

    it("VIEW-17 and VIEW-18 fade in a single step when motion is reduced", () => {
      const { built } = setup({ focus: focusingEngine, reducedMotion: true });

      frame();

      expect(shellMaterial(built(), "paint").opacity).toBe(GHOST_OPACITY);
    });

    it("VIEW-18 finishes a fade in flight at once when motion turns reduced", () => {
      const { built, update } = setup({ focus: focusingEngine });
      frame();
      expect(shellMaterial(built(), "paint").opacity).toBeGreaterThan(GHOST_OPACITY);

      update({ reducedMotion: true });
      frame();

      expect(shellMaterial(built(), "paint").opacity).toBe(GHOST_OPACITY);
    });

    it("VIEW-17 never edits the cached materials while fading", () => {
      const cache = makeCache();
      setup({ focus: engineFocused }, cache);

      settle();

      expect(cache.materials.map((material) => material.opacity)).toEqual([1, 0.4, 1]);
    });

    it("VIEW-17 leaves the assemblies opaque while the shell fades", () => {
      const { built } = setup({ focus: engineFocused });

      settle();

      for (const { object } of built().assemblies) for (const material of materialsOf(object)) expect(material.opacity).toBe(1);
    });
  });

  describe("shell hit testing", () => {
    it("VIEW-22 lets the shell take clicks in the overview, so it hides a loose part behind it", () => {
      const { primitives } = setup();

      const shell = propsOf(primitives()[0] as Element);
      const stopPropagation = vi.fn();
      shell.onClick?.({ stopPropagation });
      shell.onPointerDown?.({ stopPropagation });

      expect(stopPropagation).toHaveBeenCalledTimes(2);
    });

    it("VIEW-22 takes the handlers off the shell and makes its meshes unhittable in every other phase", () => {
      const { primitives, built, update } = setup();

      for (const focus of [focusingEngine, engineFocused, exitingEngine]) {
        update({ focus });
        expect(propsOf(primitives()[0] as Element).onClick).toBeUndefined();
        expect(propsOf(primitives()[0] as Element).onPointerDown).toBeUndefined();
        for (const mesh of meshes(built().shell)) expect(mesh.raycast).not.toBe(Mesh.prototype.raycast);
      }
    });

    it("VIEW-24 gives the shell its handlers and its raycast back in the overview", () => {
      const { primitives, built, update } = setup({ focus: engineFocused });

      update({ focus: IDLE });

      expect(propsOf(primitives()[0] as Element).onClick).toBeTypeOf("function");
      for (const mesh of meshes(built().shell)) expect(mesh.raycast).toBe(Mesh.prototype.raycast);
    });
  });

  describe("part clicks", () => {
    it("VIEW-22 sends a click on an engine-bay part to onSelect while the engine bay is focused, and stops it there", () => {
      const { primitives, built, onSelect } = setup({ focus: engineFocused });
      const part = built().assemblies[0]?.object.getObjectByName("part-engine-oil");
      const stopPropagation = vi.fn();

      propsOf(primitives()[1] as Element).onClick?.({ object: part, stopPropagation });

      expect(onSelect).toHaveBeenCalledExactlyOnceWith("engine-oil");
      expect(stopPropagation).toHaveBeenCalledTimes(1);
    });

    it("VIEW-22 ignores a click on geometry that is not a part", () => {
      const { primitives, built, onSelect } = setup({ focus: engineFocused });
      const stray = new Mesh();
      stray.name = "detail-block";
      built().assemblies[0]?.object.add(stray);
      const stopPropagation = vi.fn();

      propsOf(primitives()[1] as Element).onClick?.({ object: stray, stopPropagation });

      expect(onSelect).not.toHaveBeenCalled();
      expect(stopPropagation).not.toHaveBeenCalled();
    });

    it("VIEW-23 attaches a handler only to the assembly of the focused system", () => {
      const { primitives, update } = setup({ focus: engineFocused });
      const handlers = () => primitives().slice(1).map((element) => propsOf(element).onClick !== undefined);

      expect(handlers()).toEqual([true, false, false, false, false]);

      update({ focus: wheelsFocused });
      expect(handlers()).toEqual([false, true, true, true, true]);
    });

    it("VIEW-41 attaches no handler in the overview, where every part is inside a closed system", () => {
      const { primitives } = setup();

      expect(primitives().slice(1).map((element) => propsOf(element).onClick)).toEqual([undefined, undefined, undefined, undefined, undefined]);
    });

    it("VIEW-12 selects the tires from a click on any of the four wheels", () => {
      const { primitives, built, onSelect } = setup({ focus: wheelsFocused });

      built().assemblies.slice(1).forEach(({ object }, index) => {
        propsOf(primitives()[index + 2] as Element).onClick?.({ object: object.getObjectByName("part-tires"), stopPropagation: () => {} });
      });

      expect(onSelect.mock.calls).toEqual([["tires"], ["tires"], ["tires"], ["tires"]]);
    });

    it("VIEW-10 lets a loose part be clicked in the overview", () => {
      const { primitives, built, onSelect } = setup({ manifest: LOOSE_MANIFEST, layout: LOOSE_LAYOUT });
      const part = built().assemblies[0]?.object.getObjectByName("part-oil-filter");

      propsOf(primitives()[1] as Element).onClick?.({ object: part, stopPropagation: () => {} });

      expect(onSelect).toHaveBeenCalledExactlyOnceWith("oil-filter");
    });
  });

  describe("highlight", () => {
    const portals = (view: ReturnType<typeof setup>["view"]) => [...view.container.querySelectorAll('[data-testid="portal"]')];

    it("VIEW-41 outlines the selected part of the focused system in the accent color", () => {
      const { view } = setup({ focus: engineFocused, selectedPartId: "engine-oil" });

      const found = portals(view);
      expect(found.map((portal) => portal.getAttribute("data-container"))).toEqual(["part-engine-oil"]);
      expect(found[0]?.querySelector('[data-testid="outlines"]')).toHaveAttribute("data-color", SCENE_TOKENS.light.outline);
    });

    it("THEME-08 follows the theme for the outline color", () => {
      const { view, update } = setup({ focus: engineFocused, selectedPartId: "engine-oil" });

      update({ theme: "dark" });

      expect(portals(view)[0]?.querySelector('[data-testid="outlines"]')).toHaveAttribute("data-color", SCENE_TOKENS.dark.outline);
    });

    it("VIEW-41 draws no outline on a part inside a closed system", () => {
      const { view } = setup({ selectedPartId: "engine-oil" });

      expect(portals(view)).toHaveLength(0);
    });

    it("VIEW-41 draws no outline for a part of another system than the focused one", () => {
      const { view } = setup({ focus: engineFocused, selectedPartId: "tires" });

      expect(portals(view)).toHaveLength(0);
    });

    it("VIEW-11 outlines the tires on all four wheels when the wheels are focused", () => {
      const { view } = setup({ focus: wheelsFocused, selectedPartId: "tires" });

      expect(portals(view).map((portal) => portal.getAttribute("data-container"))).toEqual(["part-tires", "part-tires", "part-tires", "part-tires"]);
    });

    it("VIEW-10 outlines a selected loose part in the overview", () => {
      const { view } = setup({ manifest: LOOSE_MANIFEST, layout: LOOSE_LAYOUT, selectedPartId: "oil-filter" });

      expect(portals(view).map((portal) => portal.getAttribute("data-container"))).toEqual(["part-oil-filter"]);
    });

    it("VIEW-41 outlines nothing when no part is selected", () => {
      const { view } = setup({ focus: engineFocused });

      expect(portals(view)).toHaveLength(0);
    });
  });

  describe("status tint", () => {
    const emissiveOf = (built: ReturnType<typeof buildVehicleObjects>, instance: number, node: string) =>
      ((built.assemblies[instance]?.object.getObjectByName(node) as Mesh).material as MeshStandardMaterial).emissive.getHex();

    it("VIEW-10 tints the parts of the focused system with their status color", () => {
      const { built } = setup({ focus: engineFocused });

      expect(emissiveOf(built(), 0, "part-engine-oil")).toBe(new Color(STATUS_COLOR.red).getHex());
      expect(emissiveOf(built(), 0, "part-oil-filter")).toBe(new Color(STATUS_COLOR.orange).getHex());
    });

    it("VIEW-41 leaves the parts of a closed system untinted, and the tint goes when the system closes", () => {
      const { built, update } = setup({ focus: engineFocused });
      expect(emissiveOf(built(), 1, "part-tires")).toBe(0);

      update({ focus: IDLE });

      expect(emissiveOf(built(), 0, "part-engine-oil")).toBe(0);
    });

    it("VIEW-10 tints a loose part in the overview", () => {
      const { built } = setup({ manifest: LOOSE_MANIFEST, layout: LOOSE_LAYOUT });

      expect(emissiveOf(built(), 0, "part-engine-oil")).toBe(new Color(STATUS_COLOR.red).getHex());
    });
  });
});
