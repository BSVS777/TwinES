import type { BodyType } from "@/application/ports";
import type { PartId } from "@/domain/part-health/catalog";
import type { Vec3 } from "../models/types";

/** "engine-bay" or "wheel-brake" today; open for data-only additions. */
export type AssemblyId = string;
/** "engine-bay" or "wheels" today. */
export type SystemId = string;

/** Position in meters, rotation as Euler XYZ in radians (the three.js order), scale per axis. */
export interface Transform {
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

export interface Bounds {
  min: Vec3;
  max: Vec3;
}

export type ShellMatch =
  | { kind: "specific"; make: string; model: string; bodyType: BodyType }
  | { kind: "generic"; bodyType: BodyType };

export interface ShellAsset {
  /** "sedan-corolla"; equals the preset file name. */
  id: string;
  file: `/models/${string}.glb`;
  match: ShellMatch;
  /** One transform per assembly instance, from the preset JSON. Index 0 of wheel-brake is the front wheel on +Z. */
  placements: Readonly<Record<AssemblyId, readonly Transform[]>>;
}

export type AssemblySource =
  | { kind: "glb"; file: `/models/${string}.glb` }
  /** Fallback only, when the S0 decision rejects procedural assemblies. */
  | { kind: "code"; builder: string };

export interface AssemblyAsset {
  id: AssemblyId;
  source: AssemblySource;
  root: `asm-${string}`;
  /** Every member part: its node and its hotspot anchor in assembly-local space. */
  parts: Readonly<Partial<Record<PartId, { node: `part-${string}`; anchor: Vec3 }>>>;
  /** Assembly-local bounds, verified against the GLB by the contract check. */
  bounds: Bounds;
}

export interface SystemDefinition {
  id: SystemId;
  /** "Engine bay", "Wheels and brakes". */
  label: string;
  partIds: readonly PartId[];
  assembly: AssemblyId;
  /** Which placement of the assembly the camera focuses. */
  focusInstance: number;
  /** Hotspot position, assembly-local. */
  focusAnchor: Vec3;
}

export interface VehicleAssetManifest {
  shells: readonly ShellAsset[];
  assemblies: readonly AssemblyAsset[];
  systems: readonly SystemDefinition[];
}
