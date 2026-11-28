import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { applyShellOpacity, captureShellFade, setShellRaycast } from "@/components/vehicle-health/three/shell-fade";

/** A shell with an opaque paint shared by two meshes and a see-through glass at 0.8. */
function makeShell() {
  const paint = new MeshStandardMaterial({ name: "paint" });
  const glass = new MeshStandardMaterial({ name: "glass", transparent: true, opacity: 0.8, depthWrite: false });
  const root = new Group();
  const meshes = [
    new Mesh(new BoxGeometry(), paint),
    new Mesh(new BoxGeometry(), paint),
    new Mesh(new BoxGeometry(), glass),
  ];
  meshes.forEach((mesh) => root.add(mesh));
  return { root, paint, glass, meshes };
}

describe("captureShellFade", () => {
  it("VIEW-17 records each distinct material once, with the values it starts from", () => {
    const { root, paint, glass } = makeShell();

    const fade = captureShellFade(root);

    expect(fade.map((entry) => entry.material)).toEqual([paint, glass]);
    expect(fade.map(({ opacity, transparent, depthWrite }) => ({ opacity, transparent, depthWrite }))).toEqual([
      { opacity: 1, transparent: false, depthWrite: true },
      { opacity: 0.8, transparent: true, depthWrite: false },
    ]);
  });

  it("VIEW-17 records the materials of an array of materials and ignores nodes that are not meshes", () => {
    const first = new MeshStandardMaterial();
    const second = new MeshStandardMaterial({ opacity: 0.5, transparent: true });
    const root = new Group();
    root.add(new Mesh(new BoxGeometry(), [first, second]), new Group());

    expect(captureShellFade(root).map((entry) => entry.material)).toEqual([first, second]);
  });
});

describe("applyShellOpacity", () => {
  it("VIEW-17 scales every material's own opacity, so the glass stays more transparent than the paint", () => {
    const { root, paint, glass } = makeShell();
    const fade = captureShellFade(root);

    applyShellOpacity(fade, 0.5);

    expect(paint.opacity).toBeCloseTo(0.5, 12);
    expect(glass.opacity).toBeCloseTo(0.4, 12);
  });

  it("VIEW-17 makes an opaque material transparent without depth writes below full opacity", () => {
    const { root, paint } = makeShell();
    const fade = captureShellFade(root);

    applyShellOpacity(fade, 0.12);

    expect(paint.transparent).toBe(true);
    expect(paint.depthWrite).toBe(false);
  });

  it("VIEW-17 restores the starting values at full opacity, and never makes the glass write depth", () => {
    const { root, paint, glass } = makeShell();
    const fade = captureShellFade(root);
    applyShellOpacity(fade, 0.12);

    applyShellOpacity(fade, 1);

    expect({ opacity: paint.opacity, transparent: paint.transparent, depthWrite: paint.depthWrite }).toEqual({ opacity: 1, transparent: false, depthWrite: true });
    expect({ opacity: glass.opacity, transparent: glass.transparent, depthWrite: glass.depthWrite }).toEqual({ opacity: 0.8, transparent: true, depthWrite: false });
  });

  it("VIEW-17 flags a material for update only when its blend mode flips", () => {
    const { root, paint, glass } = makeShell();
    const fade = captureShellFade(root);
    const versionOf = (material: MeshStandardMaterial) => material.version;
    const paintBefore = versionOf(paint);
    const glassBefore = versionOf(glass);

    applyShellOpacity(fade, 0.6);
    const paintFlipped = versionOf(paint);
    applyShellOpacity(fade, 0.3);
    applyShellOpacity(fade, 0.1);

    expect(paintFlipped).toBeGreaterThan(paintBefore);
    expect(versionOf(paint)).toBe(paintFlipped);
    expect(versionOf(glass)).toBe(glassBefore);

    applyShellOpacity(fade, 1);
    expect(versionOf(paint)).toBeGreaterThan(paintFlipped);
  });
});

describe("setShellRaycast", () => {
  it("VIEW-22 makes every shell mesh unhittable and gives the original back", () => {
    const { root, meshes } = makeShell();
    const original = meshes.map((mesh) => mesh.raycast);

    setShellRaycast(root, false);
    for (const mesh of meshes) {
      const hits: unknown[] = [];
      mesh.raycast({} as never, hits as never);
      expect(hits).toEqual([]);
      expect(mesh.raycast).not.toBe(Mesh.prototype.raycast);
    }

    setShellRaycast(root, true);
    expect(meshes.map((mesh) => mesh.raycast)).toEqual(original);
  });

  it("VIEW-22 can be turned off twice and on twice without losing the original", () => {
    const { root, meshes } = makeShell();
    const original = meshes[0]!.raycast;

    setShellRaycast(root, false);
    setShellRaycast(root, false);
    setShellRaycast(root, true);
    setShellRaycast(root, true);

    expect(meshes[0]!.raycast).toBe(original);
  });

  it("VIEW-22 leaves a mesh that was never turned off alone", () => {
    const { root, meshes } = makeShell();
    const original = meshes[0]!.raycast;

    setShellRaycast(root, true);

    expect(meshes[0]!.raycast).toBe(original);
  });
});
