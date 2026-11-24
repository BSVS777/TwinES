import { Document, type Node } from "@gltf-transform/core";
import type { ContractInput, ProvenanceEntry } from "../../scripts/assets/contract";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import type { AssemblyAsset, ShellAsset, VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import type { Vec3 } from "@/components/vehicle-health/models/types";
import { COROLLA_PLACEMENTS, shell } from "./asset-fixtures";

/**
 * In-memory GLB fixtures built with the @gltf-transform `Document` API, so the contract tests need
 * no binary file in the repository. A valid fixture is derived from the manifest itself; a test
 * breaks it by changing one thing.
 */

export const COROLLA: ShellAsset = shell("sedan-corolla", { kind: "specific", make: "Toyota", model: "Corolla", bodyType: "sedan" }, COROLLA_PLACEMENTS);

export const FIXTURE_MANIFEST: VehicleAssetManifest = { shells: [COROLLA], assemblies: MANIFEST.assemblies, systems: [] };

export interface GlbFixture {
  bytes: number;
  document: Document;
}

const BOX_FACES = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];

/** Adds a mesh made of one primitive: a box between `min` and `max` (12 triangles) or `triangles` triangles over three vertices. */
export function addMesh(document: Document, name: string, shape: { min: Vec3; max: Vec3 } | { triangles: number }) {
  const buffer = document.getRoot().listBuffers()[0] ?? document.createBuffer();
  let positions: number[];
  let indices: number[];
  if ("min" in shape) {
    const { min, max } = shape;
    positions = [0, 1].flatMap((y) => [0, 1].flatMap((z) => [0, 1].map((x) => [x ? max[0] : min[0], y ? max[1] : min[1], z ? max[2] : min[2]]))).flat();
    // Only the bounds and the triangle count matter to the contract, so the face table is any 12 triangles.
    indices = BOX_FACES;
  } else {
    positions = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    indices = Array.from({ length: shape.triangles * 3 }, (_, index) => index % 3);
  }
  const position = document.createAccessor().setType("VEC3").setArray(new Float32Array(positions)).setBuffer(buffer);
  const index = document.createAccessor().setType("SCALAR").setArray(new Uint32Array(indices)).setBuffer(buffer);
  const material = document.createMaterial(`${name}-material`);
  const primitive = document.createPrimitive().setAttribute("POSITION", position).setIndices(index).setMaterial(material);
  return document.createMesh(name).addPrimitive(primitive);
}

export function addNode(document: Document, name: string, parent?: Node): Node {
  const node = document.createNode(name);
  if (parent) parent.addChild(node);
  else (document.getRoot().listScenes()[0] ?? document.createScene()).addChild(node);
  return node;
}

/** A quaternion for Euler XYZ angles, written out independently of the production code. */
function quaternion([x, y, z]: Vec3): [number, number, number, number] {
  const [c1, c2, c3] = [Math.cos(x / 2), Math.cos(y / 2), Math.cos(z / 2)];
  const [s1, s2, s3] = [Math.sin(x / 2), Math.sin(y / 2), Math.sin(z / 2)];
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}

/** A shell file that follows the node contract: one `shell` root with a body, and one anchor per manifest placement. */
export function validShellDocument(entry: ShellAsset = COROLLA): Document {
  const document = new Document();
  document.createBuffer();
  const root = addNode(document, "shell");
  addNode(document, "shell-body", root).setMesh(addMesh(document, "shell-body", { min: [-2, 0.15, -0.9], max: [2, 1.4, 0.9] }));
  for (const [assemblyId, transforms] of Object.entries(entry.placements)) {
    transforms.forEach((placement, index) => {
      addNode(document, `anchor-${assemblyId}-${index}`)
        .setTranslation([...placement.position])
        .setRotation(quaternion(placement.rotation))
        .setScale([...placement.scale]);
    });
  }
  return document;
}

/** An assembly file that follows the node contract; its bounds equal the manifest bounds and every part sits on its anchor. */
export function validAssemblyDocument(assembly: AssemblyAsset): Document {
  const document = new Document();
  document.createBuffer();
  const root = addNode(document, assembly.root);
  addNode(document, "detail-hull", root).setMesh(addMesh(document, "detail-hull", assembly.bounds));
  for (const entry of Object.values(assembly.parts)) {
    const [x, y, z] = entry.anchor;
    addNode(document, entry.node, root).setMesh(addMesh(document, entry.node, { min: [x - 0.05, y - 0.1, z - 0.05], max: [x + 0.05, y, z + 0.05] }));
  }
  return document;
}

export function validProvenance(file: string, preset: string): ProvenanceEntry {
  return {
    file,
    origin: { kind: "generator", generator: "tools/blender/generate.py", generatorVersion: "1.0.0", preset },
    licence: "project-original",
    tool: { blender: "5.2.3", optimizer: "@gltf-transform 4.5.1" },
    producedOn: "2026-11-26",
    paidService: false,
    noLogosBadgesOrBrandNames: true,
    images: [],
  };
}

/** An input whose file maps a test may change, to add, drop or break a GLB. */
export interface FixtureInput extends ContractInput {
  glbs: Map<string, GlbFixture>;
  unreadable: Map<string, string>;
}

/** A complete, passing input: the Corolla shell and both assemblies with their records, presets and ignore rule. */
export function validInput(): FixtureInput {
  const glbs = new Map<string, GlbFixture>([
    ["sedan-corolla.glb", { bytes: 40_000, document: validShellDocument() }],
    ...FIXTURE_MANIFEST.assemblies.map((assembly): [string, GlbFixture] => [`${assembly.id}.glb`, { bytes: 45_000, document: validAssemblyDocument(assembly) }]),
  ]);
  return {
    manifest: FIXTURE_MANIFEST,
    provenance: [validProvenance("sedan-corolla.glb", "sedan-corolla"), validProvenance("engine-bay.glb", "sedan-corolla"), validProvenance("wheel-brake.glb", "sedan-corolla")],
    presetIds: ["sedan-corolla"],
    glbs,
    unreadable: new Map(),
    gitignore: "node_modules/\ntwines/tools/blender/out/\n",
  };
}
