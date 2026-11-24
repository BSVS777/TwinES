import type { AssemblyAsset, VehicleAssetManifest } from "./types";

/**
 * Engine bay: six selectable parts spread over about 0.9 by 1.0 m. Anchors are the top of each part's
 * bounding box in assembly-local space (glTF axes, Y up, front at +X), as measured in
 * `openspec/changes/visual-polish-3d-brand/s0-findings.md`; the contract check re-measures them on the GLB.
 */
const ENGINE_BAY: AssemblyAsset = {
  id: "engine-bay",
  source: { kind: "glb", file: "/models/engine-bay.glb" },
  root: "asm-engine-bay",
  parts: {
    "engine-oil": { node: "part-engine-oil", anchor: [-0.017, 0.217, -0.008] },
    "oil-filter": { node: "part-oil-filter", anchor: [0.08, -0.024, 0.285] },
    "air-filter": { node: "part-air-filter", anchor: [0.275, 0.12, -0.396] },
    "spark-plugs": { node: "part-spark-plugs", anchor: [0.0, 0.25, 0.0] },
    coolant: { node: "part-coolant", anchor: [-0.17, 0.155, 0.418] },
    battery: { node: "part-battery", anchor: [-0.3, 0.045, -0.396] },
  },
  bounds: { min: [-0.45, -0.23, -0.522], max: [0.49, 0.25, 0.522] },
};

/**
 * One wheel with its brake. The outer side faces +Z; the pads sit inboard behind the rim, so their
 * anchor is the top of the pad box, not the face of the wheel.
 */
const WHEEL_BRAKE: AssemblyAsset = {
  id: "wheel-brake",
  source: { kind: "glb", file: "/models/wheel-brake.glb" },
  root: "asm-wheel-brake",
  parts: {
    tires: { node: "part-tires", anchor: [0, 0.32, 0] },
    "brake-pads": { node: "part-brake-pads", anchor: [0.06, 0.132, -0.05] },
  },
  bounds: { min: [-0.32, -0.32, -0.103], max: [0.32, 0.32, 0.103] },
};

/**
 * The production manifest. Shells arrive with their GLBs (the Corolla first), and systems are added together
 * with the system hotspots; until then the resolver finds no shell and the viewer draws the primitive model.
 */
export const MANIFEST: VehicleAssetManifest = {
  shells: [],
  assemblies: [ENGINE_BAY, WHEEL_BRAKE],
  systems: [],
};
