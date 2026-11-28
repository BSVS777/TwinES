import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NodeIO, type Document } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import type { VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import { FIXTURE_MANIFEST, validAssemblyDocument, validProvenance, validShellDocument } from "./glb-fixtures";

export interface FixtureRepository {
  /** The `twines/` folder of a throw-away repository: its parent holds the `.gitignore`. */
  twinesRoot: string;
  /** Where the served models live, for tests that add or break a file. */
  modelsDir: string;
  cleanup: () => void;
}

/**
 * Writes a small repository to a temporary folder for `manifest`: one optimized GLB per shell and per assembly
 * (all compressed with meshopt, as the optimizer produces them), their provenance record, one preset file per
 * shell and a `.gitignore` with the raw-export rule.
 */
export async function loadFixtureRepository(manifest: VehicleAssetManifest = FIXTURE_MANIFEST): Promise<FixtureRepository> {
  const root = mkdtempSync(join(tmpdir(), "twines-contract-"));
  const twinesRoot = join(root, "twines");
  const modelsDir = join(twinesRoot, "public", "models");
  mkdirSync(modelsDir, { recursive: true });
  mkdirSync(join(twinesRoot, "tools", "blender", "presets"), { recursive: true });

  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  const documents: [string, Document][] = [
    ...manifest.shells.map((shell): [string, Document] => [`${shell.id}.glb`, validShellDocument(shell)]),
    ...manifest.assemblies.map((assembly): [string, Document] => [`${assembly.id}.glb`, validAssemblyDocument(assembly)]),
  ];
  for (const [file, document] of documents) {
    await document.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
    writeFileSync(join(modelsDir, file), await io.writeBinary(document));
  }
  const provenance = documents.map(([file]) => validProvenance(file, manifest.shells.find((shell) => `${shell.id}.glb` === file)?.id ?? "sedan-corolla"));
  writeFileSync(join(modelsDir, "provenance.json"), JSON.stringify(provenance, null, 2));
  for (const id of [...new Set(["sedan-corolla", ...manifest.shells.map((shell) => shell.id)])]) {
    writeFileSync(join(twinesRoot, "tools", "blender", "presets", `${id}.json`), JSON.stringify({ id }));
  }
  writeFileSync(join(root, ".gitignore"), "node_modules/\ntwines/tools/blender/out/\n");

  return { twinesRoot, modelsDir, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}
