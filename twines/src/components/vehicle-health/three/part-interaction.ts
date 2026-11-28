import type { Color, Material, Mesh, MeshStandardMaterial, Object3D } from "three";
import type { PartId } from "@/domain/part-health/catalog";
import type { HealthStatus } from "@/domain/part-health/health-estimator";
import type { SceneLayout } from "../assets/scene-layout";
import type { AssemblyAsset, SystemId } from "../assets/types";
import { STATUS_COLOR } from "../status-colors";

/** How strongly an interactive part glows in its status color: a hint on top of the part's own look (0.3 turned dark rubber into a solid color in the app). */
export const TINT_INTENSITY = 0.12;

/** The userData key under which `isolatePartMaterials` keeps a part's starting glow. */
export const BASE_EMISSIVE = "baseEmissive";

export interface BaseEmissive {
  color: Color;
  intensity: number;
}

/**
 * The parts the user can act on right now: the parts of the open system, or in the overview the parts
 * that belong to no system. A part inside a closed system is never interactive, so it is not highlighted.
 */
export function interactivePartIds(layout: SceneLayout, activeId: SystemId | null): ReadonlySet<PartId> {
  const ids = (Object.entries(layout.parts) as [PartId, NonNullable<SceneLayout["parts"][PartId]>][])
    .filter(([, part]) => (activeId === null ? part.systemId === null : part.systemId === activeId))
    .map(([partId]) => partId);
  return new Set(ids);
}

/** The part a hit object belongs to: its own `part-*` node, or the nearest ancestor that is one. Null for anything else. */
export function partIdOfObject(assembly: AssemblyAsset, object: Object3D | null | undefined): PartId | null {
  const byNode = new Map((Object.entries(assembly.parts) as [PartId, { node: string }][]).map(([partId, entry]) => [entry.node, partId]));
  for (let node = object; node; node = node.parent) {
    const partId = byNode.get(node.name);
    if (partId) return partId;
  }
  return null;
}

/** The mesh of a part inside one assembly instance, or null when the file does not hold it. */
export function partMesh(instance: Object3D, assembly: AssemblyAsset, partId: PartId): Mesh | null {
  const entry = assembly.parts[partId];
  const node = entry ? instance.getObjectByName(entry.node) : undefined;
  return node && (node as Mesh).isMesh ? (node as Mesh) : null;
}

/**
 * Tints the parts the user can act on with a low glow in their status color, and gives every other part its
 * original glow back. A part with no known status, or no node in the file, is left alone.
 */
export function tintParts(
  instance: Object3D,
  assembly: AssemblyAsset,
  statusOf: (partId: PartId) => HealthStatus | undefined,
  interactive: ReadonlySet<PartId>,
): void {
  for (const partId of Object.keys(assembly.parts) as PartId[]) {
    const mesh = partMesh(instance, assembly, partId);
    const material = mesh?.material as (Material & Partial<MeshStandardMaterial>) | undefined;
    const base = mesh?.userData[BASE_EMISSIVE] as BaseEmissive | undefined;
    if (!mesh || !material?.emissive || !base) continue;
    const status = statusOf(partId);
    if (interactive.has(partId) && status !== undefined) {
      material.emissive.set(STATUS_COLOR[status]);
      material.emissiveIntensity = TINT_INTENSITY;
    } else {
      material.emissive.copy(base.color);
      material.emissiveIntensity = base.intensity;
    }
  }
}
