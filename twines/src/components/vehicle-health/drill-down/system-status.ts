import type { PartId } from "@/domain/part-health/catalog";
import type { HealthStatus } from "@/domain/part-health/health-estimator";
import { worstStatus } from "@/domain/part-health/status";
import type { SceneLayout } from "../assets/scene-layout";
import type { SystemId } from "../assets/types";
import { STATUS_LABEL, type PartRow } from "../part-rows";

/**
 * The worst status among a system's parts, or null when they are all green. A system has no status of
 * its own: this is derived from the rows every time, so it follows a service without any stored value,
 * and it never feeds back into the overall status or the list.
 */
export function systemAttention(partIds: readonly PartId[], parts: readonly PartRow[]): HealthStatus | null {
  const worst = worstStatus(parts.filter((part) => partIds.includes(part.partId)).map((part) => part.status));
  return worst === "green" ? null : worst;
}

/** The system that holds the part, or null when nothing is selected or no system holds it (a loose part). */
export function systemContainingPart(systems: SceneLayout["systems"], partId: PartId | null): SystemId | null {
  if (partId === null) return null;
  return systems.find((system) => system.partIds.includes(partId))?.id ?? null;
}

/**
 * The accessible name of a system hotspot, for example "Engine bay, attention: Orange, contains the
 * selected part: Engine oil". The status and the selection are written out so color is never the only cue.
 */
export function systemHotspotLabel({
  label,
  attention,
  selectedPartName,
}: {
  label: string;
  attention: HealthStatus | null;
  selectedPartName: string | null;
}): string {
  const details = [
    ...(attention === null ? [] : [`attention: ${STATUS_LABEL[attention]}`]),
    ...(selectedPartName === null ? [] : [`contains the selected part: ${selectedPartName}`]),
  ];
  return [label, ...details].join(", ");
}
