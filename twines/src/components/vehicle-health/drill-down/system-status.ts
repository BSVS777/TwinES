import type { PartId } from "@/domain/part-health/catalog";
import type { HealthStatus } from "@/domain/part-health/health-estimator";
import { worstStatus } from "@/domain/part-health/status";
import type { SceneLayout } from "../assets/scene-layout";
import type { SystemId } from "../assets/types";
import { STATUS_LABEL, type PartRow } from "../part-rows";
import type { FocusState } from "./focus-machine";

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

/**
 * What a screen reader is told as the drill-down changes: which system opened, how many parts it offers
 * and how to leave, then that the overview is back. Null in the overview, so the live region is left as
 * it is (it keeps the last message until the next system opens). The camera flight is silent otherwise,
 * because focus moves to the back control and its name alone does not say where the user is.
 */
export function focusAnnouncement(state: FocusState, system: { label: string; partIds: readonly PartId[] } | null): string | null {
  if (state.phase === "idle") return null;
  if (state.phase === "exiting") return "Back to the overview.";
  const way = "Press Escape or use the Back to overview button to return.";
  if (system === null) return `System opened: its parts can be selected. ${way}`;
  const count = system.partIds.length;
  return `${system.label} opened: ${count} ${count === 1 ? "part" : "parts"} can be selected. ${way}`;
}
