import type { PartId } from "@/domain/part-health/catalog";
import type { Vec3 } from "../models/types";
import type { AssemblyAsset, Bounds, ShellAsset, SystemDefinition, SystemId, Transform, VehicleAssetManifest } from "./types";

/** Meters added on every side of a system's focus box, so the camera frames the system with room around it. */
export const FOCUS_BOX_MARGIN = 0.2;

export interface PartLayout {
  /** World position of the part's hotspot. */
  position: Vec3;
  /** The system the part belongs to, or null for a loose part with a direct hotspot. */
  systemId: SystemId | null;
}

export interface SystemLayout {
  id: SystemId;
  label: string;
  /** World position of the system hotspot. */
  anchor: Vec3;
  partIds: readonly PartId[];
  /** The box the camera frames when the system is focused. */
  focusBox: Bounds;
}

export interface SceneLayout {
  systems: readonly SystemLayout[];
  /** Every part that some assembly maps. */
  parts: Readonly<Partial<Record<PartId, PartLayout>>>;
  /** The shell and every GLB assembly, for the loader. */
  assetUrls: readonly string[];
}

const rotateX = ([x, y, z]: Vec3, angle: number): Vec3 => [x, y * Math.cos(angle) - z * Math.sin(angle), y * Math.sin(angle) + z * Math.cos(angle)];
const rotateY = ([x, y, z]: Vec3, angle: number): Vec3 => [x * Math.cos(angle) + z * Math.sin(angle), y, -x * Math.sin(angle) + z * Math.cos(angle)];
const rotateZ = ([x, y, z]: Vec3, angle: number): Vec3 => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle), z];

/** Scale, then rotate (Euler XYZ, the three.js order: Rx * Ry * Rz), then translate a point given in assembly space. */
function place(point: Vec3, { position, rotation, scale }: Transform): Vec3 {
  const scaled: Vec3 = [point[0] * scale[0], point[1] * scale[1], point[2] * scale[2]];
  const [x, y, z] = rotateX(rotateY(rotateZ(scaled, rotation[2]), rotation[1]), rotation[0]);
  return [x + position[0], y + position[1], z + position[2]];
}

/** The axis-aligned box that encloses the placed bounds, grown by the margin. */
function placeBounds({ min, max }: Bounds, transform: Transform): Bounds {
  const corners = [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((y) => [min[2], max[2]].map((z): Vec3 => place([x, y, z], transform))));
  const lowest = (axis: 0 | 1 | 2) => Math.min(...corners.map((corner) => corner[axis])) - FOCUS_BOX_MARGIN;
  const highest = (axis: 0 | 1 | 2) => Math.max(...corners.map((corner) => corner[axis])) + FOCUS_BOX_MARGIN;
  return { min: [lowest(0), lowest(1), lowest(2)], max: [highest(0), highest(1), highest(2)] };
}

/** The shell's transforms for an assembly; a missing entry is a manifest error, not a runtime case. */
function placementsOf(shell: ShellAsset, assemblyId: string): readonly Transform[] {
  const transforms = shell.placements[assemblyId];
  if (!transforms) throw new Error(`shell ${shell.id} has no placement for assembly ${assemblyId}`);
  return transforms;
}

function instanceOf(shell: ShellAsset, assemblyId: string, index: number): Transform {
  const transforms = placementsOf(shell, assemblyId);
  const transform = transforms[index];
  if (!transform) throw new Error(`instance ${index} of ${assemblyId} is outside shell ${shell.id}'s ${transforms.length} placements`);
  return transform;
}

function layoutSystem(manifest: VehicleAssetManifest, shell: ShellAsset, system: SystemDefinition): SystemLayout {
  const assembly = manifest.assemblies.find((candidate) => candidate.id === system.assembly);
  if (!assembly) throw new Error(`system ${system.id} declares assembly "${system.assembly}", which is not in the manifest`);
  const count = placementsOf(shell, system.assembly).length;
  if (system.focusInstance < 0 || system.focusInstance >= count) {
    throw new Error(`system ${system.id} focusInstance ${system.focusInstance} is outside shell ${shell.id}'s ${count} placements`);
  }
  const transform = instanceOf(shell, system.assembly, system.focusInstance);
  return {
    id: system.id,
    label: system.label,
    anchor: place(system.focusAnchor, transform),
    partIds: system.partIds,
    focusBox: placeBounds(assembly.bounds, transform),
  };
}

function layoutParts(manifest: VehicleAssetManifest, shell: ShellAsset): Partial<Record<PartId, PartLayout>> {
  const parts: Partial<Record<PartId, PartLayout>> = {};
  for (const assembly of manifest.assemblies) {
    for (const [id, entry] of Object.entries(assembly.parts) as [PartId, NonNullable<AssemblyAsset["parts"][PartId]>][]) {
      const system = manifest.systems.find((candidate) => candidate.assembly === assembly.id && candidate.partIds.includes(id));
      const transform = instanceOf(shell, assembly.id, system?.focusInstance ?? 0);
      parts[id] = { position: place(entry.anchor, transform), systemId: system?.id ?? null };
    }
  }
  return parts;
}

/**
 * Computes, from the manifest and a resolved shell alone, everything the viewer needs to place its
 * hotspots and aim its camera, without waiting for the GLBs to load.
 */
export function buildSceneLayout(manifest: VehicleAssetManifest, shell: ShellAsset): SceneLayout {
  const glbAssemblies = manifest.assemblies.flatMap(({ source }) => (source.kind === "glb" ? [source.file] : []));
  return {
    systems: manifest.systems.map((system) => layoutSystem(manifest, shell, system)),
    parts: layoutParts(manifest, shell),
    assetUrls: [shell.file, ...new Set(glbAssemblies)],
  };
}
