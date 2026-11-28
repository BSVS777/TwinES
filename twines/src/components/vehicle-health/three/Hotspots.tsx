"use client";

import { useEffect, useRef } from "react";
import { Html } from "@react-three/drei";
import type { PartId } from "@/domain/part-health/catalog";
import type { HealthStatus } from "@/domain/part-health/health-estimator";
import type { SystemId } from "../assets/types";
import { systemHotspotLabel } from "../drill-down/system-status";
import type { Vec3 } from "../models/types";
import { STATUS_LABEL, type PartRow } from "../part-rows";
import { StatusBadge } from "../StatusBadge";
import styles from "../Vehicle3D.module.css";

/** Where one part's hotspot sits, in world space. */
export interface HotspotSpec {
  partId: PartId;
  position: Vec3;
}

/** What one system hotspot shows: its label, where it sits, the worst status inside it and, when the selection is inside it, that part's name. */
export interface SystemHotspotSpec {
  id: SystemId;
  label: string;
  position: Vec3;
  attention: HealthStatus | null;
  selectedPartName: string | null;
}

interface HotspotsProps {
  specs: readonly HotspotSpec[];
  parts: readonly PartRow[];
  selectedPartId: PartId | null;
  onSelect: (partId: PartId) => void;
  /** The stage element the buttons are appended to; see Vehicle3D for why it is fixed. */
  portal: { current: HTMLElement };
  /**
   * True when nothing is drawn under the button, as on a shell where the part is hidden inside the
   * body: the button itself then carries the status color. On the primitive model a colored sphere
   * sits under a transparent ring instead.
   */
  filled: boolean;
}

/**
 * One real button per part, anchored in the scene, so the model is operable by keyboard, screen
 * readers and tests. The button is named with the part and its status as text.
 */
export function Hotspots({ specs, parts, selectedPartId, onSelect, portal, filled }: HotspotsProps) {
  return parts.flatMap((part) => {
    const spec = specs.find((candidate) => candidate.partId === part.partId);
    if (!spec) return [];
    return (
      <Html key={part.partId} position={[...spec.position]} center zIndexRange={[20, 0]} portal={portal}>
        <button
          type="button"
          className={filled ? `${styles.hotspot} ${styles.hotspotFilled}` : styles.hotspot}
          data-status={part.status}
          aria-label={`${part.name}: ${STATUS_LABEL[part.status]}`}
          aria-pressed={part.partId === selectedPartId}
          onClick={() => onSelect(part.partId)}
        />
      </Html>
    );
  });
}

interface SystemButtonProps {
  spec: SystemHotspotSpec;
  expanded: boolean;
  /** Take keyboard focus when the button appears: the user has just left this system. */
  takeFocus: boolean;
  onOpen: (systemId: SystemId) => void;
}

function SystemButton({ spec, expanded, takeFocus, onOpen }: SystemButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (takeFocus) button.current?.focus();
  }, [takeFocus]);

  return (
    <button
      ref={button}
      type="button"
      className={styles.system}
      data-system-id={spec.id}
      aria-expanded={expanded}
      aria-label={systemHotspotLabel(spec)}
      onClick={() => onOpen(spec.id)}
    >
      <span className={styles.systemLabel}>{spec.label}</span>
      {spec.attention !== null && <StatusBadge status={spec.attention} />}
      {spec.selectedPartName !== null && (
        <span className={styles.systemMarker}>
          <svg className={styles.systemMarkerIcon} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
            <path d="M6 1 11 6 6 11 1 6Z" />
          </svg>
          Selected part inside
        </span>
      )}
    </button>
  );
}

interface SystemHotspotsProps {
  systems: readonly SystemHotspotSpec[];
  /** The system being entered or focused; its own hotspot is not offered then, so this is false on every button shown. */
  activeSystemId: SystemId | null;
  /** The system the user is leaving: its hotspot takes keyboard focus as it comes back. */
  focusSystemId: SystemId | null;
  onOpen: (systemId: SystemId) => void;
  portal: { current: HTMLElement };
}

/**
 * One real button per system, anchored on the assembly it opens. It shows the label, the worst status
 * of the parts inside as text with its color, and a marker with text when the selected part is inside,
 * and its accessible name says the same, so color is never the only cue.
 */
export function SystemHotspots({ systems, activeSystemId, focusSystemId, onOpen, portal }: SystemHotspotsProps) {
  return systems.map((spec) => (
    <Html key={spec.id} position={[...spec.position]} center zIndexRange={[20, 0]} portal={portal}>
      <SystemButton spec={spec} expanded={activeSystemId === spec.id} takeFocus={focusSystemId === spec.id} onOpen={onOpen} />
    </Html>
  ));
}
