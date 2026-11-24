"use client";

import { Html } from "@react-three/drei";
import type { PartId } from "@/domain/part-health/catalog";
import type { Vec3 } from "../models/types";
import { STATUS_LABEL, type PartRow } from "../part-rows";
import styles from "../Vehicle3D.module.css";

/** Where one part's hotspot sits, in world space. */
export interface HotspotSpec {
  partId: PartId;
  position: Vec3;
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
