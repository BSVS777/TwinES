import type { BodyType } from "@/application/ports";
import type { ShellAsset, ShellMatch, Transform, VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import type { Vec3 } from "@/components/vehicle-health/models/types";
import corolla from "../../tools/blender/presets/sedan-corolla.json";

const IDENTITY_ROTATION: Vec3 = [0, 0, 0];
const UNIT_SCALE: Vec3 = [1, 1, 1];

/** A transform with no rotation and unit scale unless told otherwise. */
export function transform(position: Vec3, rotation: Vec3 = IDENTITY_ROTATION, scale: Vec3 = UNIT_SCALE): Transform {
  return { position, rotation, scale };
}

/** The Corolla placements exactly as the committed preset declares them, read through the relative JSON import. */
export const COROLLA_PLACEMENTS = corolla.placements as unknown as Readonly<Record<string, readonly Transform[]>>;

/** A shell entry; `placements` defaults to none because the resolver never reads them. */
export function shell(
  id: string,
  match: ShellMatch,
  placements: ShellAsset["placements"] = {},
): ShellAsset {
  return { id, file: `/models/${id}.glb`, match, placements };
}

const specific = (make: string, model: string, bodyType: BodyType): ShellMatch => ({ kind: "specific", make, model, bodyType });
const generic = (bodyType: BodyType): ShellMatch => ({ kind: "generic", bodyType });

/** The final catalog of 8 shells (ASSET-01) with no assemblies, for the resolver tests. */
export const RESOLVER_SHELLS: readonly ShellAsset[] = [
  shell("sedan-corolla", specific("Toyota", "Corolla", "sedan")),
  shell("sedan-generic", generic("sedan")),
  shell("hatchback-fit", specific("Honda", "Fit", "hatchback")),
  shell("hatchback-generic", generic("hatchback")),
  shell("suv-tucson", specific("Hyundai", "Tucson", "suv")),
  shell("suv-generic", generic("suv")),
  shell("pickup-hilux", specific("Toyota", "Hilux", "pickup")),
  shell("pickup-generic", generic("pickup")),
];

export const RESOLVER_MANIFEST: VehicleAssetManifest = { shells: RESOLVER_SHELLS, assemblies: [], systems: [] };
