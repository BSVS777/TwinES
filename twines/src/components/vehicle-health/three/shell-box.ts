import { Box3, type Object3D } from "three";
import type { Bounds } from "../assets/types";

/**
 * The box the overview camera must keep in view: the loaded shell, from the ground up (the wheels the
 * assemblies add stand on it, below the shell's own lowest point). Null when there is nothing to
 * measure (no model, an empty one, or one that is not a three.js object), so the camera keeps its default box.
 */
export function measureShellBox(model: Object3D | undefined): Bounds | null {
  if (!model || typeof model.traverse !== "function") return null;
  const box = new Box3().setFromObject(model);
  if (box.isEmpty() || ![...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite)) return null;
  return { min: [box.min.x, Math.min(box.min.y, 0), box.min.z], max: [box.max.x, box.max.y, box.max.z] };
}
