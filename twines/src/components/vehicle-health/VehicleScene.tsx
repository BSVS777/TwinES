"use client";

import { SCENE_TOKENS, type ResolvedTheme } from "@/components/brand/theme/scene-tokens";
import { hotspotAppearance } from "./status-colors";
import type { BodyModel } from "./models";
import type { PartRow } from "./part-rows";
import type { PartId } from "@/domain/part-health/catalog";

interface VehicleSceneProps {
  model: BodyModel;
  parts: readonly PartRow[];
  selectedPartId: PartId | null;
  onSelect: (partId: PartId) => void;
  /** Which token set colors the scene; the active theme is wired in by the container. */
  theme?: ResolvedTheme;
}

const HOTSPOT_RADIUS = 0.11;

/**
 * Everything drawn inside the canvas: lights, a ground disc, the vehicle built from boxes and
 * cylinders, and one colored sphere per part. The buttons that make the spheres reachable by
 * keyboard are added by Vehicle3D, so this file is pure rendering.
 */
export function VehicleScene({ model, parts, selectedPartId, onSelect, theme = "light" }: VehicleSceneProps) {
  const colors = SCENE_TOKENS[theme];
  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, 8, 4]} intensity={1.5} />
      <directionalLight position={[-5, 3, -4]} intensity={0.5} />

      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4.5, 48]} />
        <meshStandardMaterial color={colors.ground} />
      </mesh>

      <mesh position={[...model.body.position]}>
        <boxGeometry args={[...model.body.size]} />
        <meshStandardMaterial color={colors.body} />
      </mesh>
      <mesh position={[...model.cabin.position]}>
        <boxGeometry args={[...model.cabin.size]} />
        <meshStandardMaterial color={colors.cabin} />
      </mesh>

      {model.wheels.map((wheel) => (
        <mesh key={wheel.join(",")} position={[...wheel]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[model.wheelRadius, model.wheelRadius, model.wheelWidth, 24]} />
          <meshStandardMaterial color={colors.wheel} />
        </mesh>
      ))}

      {parts.map((part) => {
        const look = hotspotAppearance(part.status, part.partId === selectedPartId);
        return (
          <mesh
            key={part.partId}
            position={[...model.hotspots[part.partId]]}
            scale={look.scale}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(part.partId);
            }}
          >
            <sphereGeometry args={[HOTSPOT_RADIUS, 24, 16]} />
            <meshStandardMaterial color={look.color} emissive={look.color} emissiveIntensity={look.emissiveIntensity} />
          </mesh>
        );
      })}
    </>
  );
}
