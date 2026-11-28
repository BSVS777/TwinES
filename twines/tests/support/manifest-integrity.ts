import type { VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import { MAINTENANCE_CATALOG } from "@/domain/part-health/catalog";
import { crowdedPairs } from "../../scripts/assets/contract";

/**
 * The manifest integrity rules as pure functions over any manifest, so the same rules run on the real
 * manifest and on fixture manifests built to break them. Each returns human-readable problems; an empty
 * list means the rule holds.
 */

const CATALOG_IDS: readonly string[] = MAINTENANCE_CATALOG.map((part) => part.id);

const isVec3 = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 3 && value.every((component) => typeof component === "number" && Number.isFinite(component));

/** ASSET-02: each catalog part is mapped by exactly one node, and no node maps outside the catalog. */
export function partMappingProblems(manifest: VehicleAssetManifest): string[] {
  const problems: string[] = [];
  const mappedBy = new Map<string, string[]>();
  const nodes = new Map<string, string[]>();
  for (const assembly of manifest.assemblies) {
    for (const [partId, entry] of Object.entries(assembly.parts)) {
      mappedBy.set(partId, [...(mappedBy.get(partId) ?? []), assembly.id]);
      if (entry) nodes.set(entry.node, [...new Set([...(nodes.get(entry.node) ?? []), partId])]);
      if (!CATALOG_IDS.includes(partId)) problems.push(`assembly ${assembly.id} maps "${partId}", which is not a catalog part`);
    }
  }
  for (const id of CATALOG_IDS) {
    const owners = mappedBy.get(id) ?? [];
    if (owners.length !== 1) problems.push(`part ${id} is mapped ${owners.length} times (${owners.join(", ") || "never"}), expected once`);
  }
  for (const [node, partIds] of nodes) {
    if (partIds.length > 1) problems.push(`node ${node} maps more than one part (${partIds.join(", ")})`);
  }
  return problems;
}

/** ASSET-03: system members are catalog parts of the system's own assembly, in one system only; every system is complete. */
export function systemProblems(manifest: VehicleAssetManifest): string[] {
  const problems: string[] = [];
  const owners = new Map<string, string[]>();
  for (const system of manifest.systems) {
    const assembly = manifest.assemblies.find((candidate) => candidate.id === system.assembly);
    if (!assembly) problems.push(`system ${system.id} declares assembly "${system.assembly}", which is not in the manifest`);
    if (system.label.trim() === "") problems.push(`system ${system.id} has no label`);
    if (!isVec3(system.focusAnchor)) problems.push(`system ${system.id} has no valid focus anchor`);
    for (const partId of system.partIds) {
      owners.set(partId, [...(owners.get(partId) ?? []), system.id]);
      if (!CATALOG_IDS.includes(partId)) problems.push(`system ${system.id} lists "${partId}", which is not a catalog part`);
      else if (assembly && !assembly.parts[partId]) problems.push(`system ${system.id} lists ${partId}, which assembly ${assembly.id} does not map`);
    }
  }
  for (const [partId, systemIds] of owners) {
    if (systemIds.length > 1) problems.push(`part ${partId} belongs to more than one system (${systemIds.join(", ")})`);
  }
  return problems;
}

/** ASSET-05: every shell places every assembly that maps a part, with valid transforms, and each focus instance exists. */
export function placementProblems(manifest: VehicleAssetManifest): string[] {
  const problems: string[] = [];
  const placed = manifest.assemblies.filter((assembly) => Object.keys(assembly.parts).length > 0);
  for (const shell of manifest.shells) {
    for (const assembly of placed) {
      const transforms = shell.placements[assembly.id] ?? [];
      if (transforms.length === 0) problems.push(`shell ${shell.id} has no placement for assembly ${assembly.id}`);
      for (const [index, entry] of transforms.entries()) {
        if (![entry.position, entry.rotation, entry.scale].every(isVec3)) {
          problems.push(`shell ${shell.id} placement ${assembly.id}[${index}] is not made of finite 3-vectors`);
        }
      }
    }
    for (const system of manifest.systems) {
      const count = shell.placements[system.assembly]?.length ?? 0;
      if (system.focusInstance < 0 || system.focusInstance >= count) {
        problems.push(`system ${system.id} focusInstance ${system.focusInstance} is outside shell ${shell.id}'s ${count} placements`);
      }
    }
  }
  return problems;
}

/** ASSET-35: each shell has exactly one preset file; with `enforceOrphans`, no preset exists for a shell outside the manifest. */
export function presetProblems(manifest: VehicleAssetManifest, presetIds: readonly string[], enforceOrphans = true): string[] {
  const problems: string[] = [];
  for (const shell of manifest.shells) {
    const copies = presetIds.filter((id) => id === shell.id).length;
    if (copies !== 1) problems.push(`shell ${shell.id} has ${copies} presets, expected exactly one`);
  }
  if (enforceOrphans) {
    for (const id of presetIds) {
      if (!manifest.shells.some((shell) => shell.id === id)) problems.push(`preset ${id} has no shell in the manifest`);
    }
  }
  return problems;
}

/** Hotspot separation: in each assembly every part hotspot is far enough from the others to be clicked on its own. */
export function hotspotSeparationProblems(manifest: VehicleAssetManifest): string[] {
  return manifest.assemblies.flatMap((assembly) =>
    crowdedPairs(Object.entries(assembly.parts).map(([partId, entry]) => [partId, entry.anchor] as const)).map((problem) => `assembly ${assembly.id}: ${problem}`),
  );
}
