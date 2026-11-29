import { BoxGeometry, Group, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { measureShellBox } from "@/components/vehicle-health/three/shell-box";

function mesh(size: [number, number, number], position: [number, number, number]): Mesh {
  const result = new Mesh(new BoxGeometry(...size));
  result.position.set(...position);
  return result;
}

describe("measureShellBox", () => {
  it("VIEW-45 is the box around every mesh of the model, placed by its nodes", () => {
    const model = new Group();
    model.add(mesh([4, 1, 2], [0.5, 0.75, 0]), mesh([1, 1, 1], [-2, 1.5, 0.5]));
    model.scale.set(1, 1, 1);

    const box = measureShellBox(model);

    expect(box?.min).toEqual([-2.5, 0, -1]);
    expect(box?.max).toEqual([2.5, 2, 1]);
  });

  it("VIEW-45 reaches down to the ground, because the wheels the assemblies add stand on it", () => {
    const model = new Group();
    model.add(mesh([4, 1, 2], [0, 1, 0]));

    expect(measureShellBox(model)?.min[1]).toBe(0);
  });

  it("VIEW-45 keeps the model's own scale and rotation (a quantized GLB carries its scale on a node)", () => {
    const model = new Group();
    const inner = new Group();
    inner.scale.set(2, 2, 2);
    inner.add(mesh([1, 1, 1], [0, 1, 0]));
    model.add(inner);

    const box = measureShellBox(model);

    expect(box?.min).toEqual([-1, 0, -1]);
    expect(box?.max).toEqual([1, 3, 1]);
  });

  it.each([
    ["nothing", undefined],
    ["an empty group", new Group()],
    ["something that is not a model", {} as never],
  ])("VIEW-45 is null for %s, so the camera keeps the default box", (_name, model) => {
    expect(measureShellBox(model)).toBeNull();
  });
});
