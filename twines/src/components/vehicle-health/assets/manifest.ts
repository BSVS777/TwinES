import corolla from "../../../../tools/blender/presets/sedan-corolla.json";
import genericHatchback from "../../../../tools/blender/presets/hatchback-generic.json";
import genericPickup from "../../../../tools/blender/presets/pickup-generic.json";
import genericSedan from "../../../../tools/blender/presets/sedan-generic.json";
import genericSuv from "../../../../tools/blender/presets/suv-generic.json";
import fit from "../../../../tools/blender/presets/hatchback-fit.json";
import hilux from "../../../../tools/blender/presets/pickup-hilux.json";
import tucson from "../../../../tools/blender/presets/suv-tucson.json";
import type { AssemblyAsset, ShellAsset, SystemDefinition, VehicleAssetManifest } from "./types";

/**
 * Engine bay: six selectable parts spread over about 0.9 by 1.0 m. Anchors are the top of each part's
 * bounding box in assembly-local space (glTF axes, Y up, front at +X), as measured in
 * `openspec/changes/visual-polish-3d-brand/s0-findings.md`; the contract check re-measures them on the GLB
 * and requires every two of them to be at least `MIN_PART_ANCHOR_SEPARATION` apart, so each can be clicked.
 */
const ENGINE_BAY: AssemblyAsset = {
  id: "engine-bay",
  source: { kind: "glb", file: "/models/engine-bay.glb" },
  root: "asm-engine-bay",
  parts: {
    "engine-oil": { node: "part-engine-oil", anchor: [0.058, 0.217, -0.157] },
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
 * The Toyota Corolla shell. The placements are the preset JSON the generator also reads, so the anchors in
 * the GLB and the transforms here cannot drift apart; the contract check compares them on the real file.
 */
const SEDAN_COROLLA: ShellAsset = {
  id: "sedan-corolla",
  file: "/models/sedan-corolla.glb",
  match: { kind: "specific", make: "Toyota", model: "Corolla", bodyType: "sedan" },
  placements: corolla.placements as unknown as ShellAsset["placements"],
};

/**
 * The generic sedan shell: any sedan that has no shell of its own (the seeded Nissan Sentra, for one). Same sedan
 * topology as the Corolla with its own proportions; the placements are its preset JSON, as for the Corolla.
 */
const SEDAN_GENERIC: ShellAsset = {
  id: "sedan-generic",
  file: "/models/sedan-generic.glb",
  match: { kind: "generic", bodyType: "sedan" },
  placements: genericSedan.placements as unknown as ShellAsset["placements"],
};

/**
 * The other three specific shells and the three generic ones. Each pair is one body type: the specific shell has the
 * proportions of the seeded model, the generic one is a different, plainer proportion of the same topology. The
 * placements are the preset JSON the generator also reads, as for the sedans.
 */
const specific = (id: string, make: string, model: string, bodyType: "hatchback" | "suv" | "pickup", preset: { placements: unknown }): ShellAsset => ({
  id,
  file: `/models/${id}.glb`,
  match: { kind: "specific", make, model, bodyType },
  placements: preset.placements as ShellAsset["placements"],
});

const generic = (id: string, bodyType: "hatchback" | "suv" | "pickup", preset: { placements: unknown }): ShellAsset => ({
  id,
  file: `/models/${id}.glb`,
  match: { kind: "generic", bodyType },
  placements: preset.placements as ShellAsset["placements"],
});

const HATCHBACK_FIT = specific("hatchback-fit", "Honda", "Fit", "hatchback", fit);
const HATCHBACK_GENERIC = generic("hatchback-generic", "hatchback", genericHatchback);
const SUV_TUCSON = specific("suv-tucson", "Hyundai", "Tucson", "suv", tucson);
const SUV_GENERIC = generic("suv-generic", "suv", genericSuv);
const PICKUP_HILUX = specific("pickup-hilux", "Toyota", "Hilux", "pickup", hilux);
const PICKUP_GENERIC = generic("pickup-generic", "pickup", genericPickup);

/**
 * The two systems. Each hotspot sits on top of the assembly it opens, in assembly-local space (the
 * engine bay's is above the spark plugs, the wheels' on the outer face of the hub), and the camera
 * focuses instance 0 of the assembly: the engine bay, and the front wheel on the +Z side.
 */
const SYSTEMS: readonly SystemDefinition[] = [
  {
    id: "engine-bay",
    label: "Engine bay",
    partIds: ["engine-oil", "oil-filter", "air-filter", "spark-plugs", "coolant", "battery"],
    assembly: "engine-bay",
    focusInstance: 0,
    focusAnchor: [0, 0.25, 0],
  },
  {
    id: "wheels",
    label: "Wheels and brakes",
    partIds: ["tires", "brake-pads"],
    assembly: "wheel-brake",
    focusInstance: 0,
    focusAnchor: [0, 0, 0.1],
  },
];

/** The production manifest: eight shells (a specific and a generic one per body type), and every part belongs to one of the two systems. */
export const MANIFEST: VehicleAssetManifest = {
  shells: [SEDAN_COROLLA, SEDAN_GENERIC, HATCHBACK_FIT, HATCHBACK_GENERIC, SUV_TUCSON, SUV_GENERIC, PICKUP_HILUX, PICKUP_GENERIC],
  assemblies: [ENGINE_BAY, WHEEL_BRAKE],
  systems: SYSTEMS,
};
