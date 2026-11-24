import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { NodeIO, type Document } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { trianglesOf } from "./contract";

/**
 * `npm run assets:optimize -- [id ...]`: turns the raw Blender exports in `tools/blender/out/<id>.glb`
 * into the files the app serves, `public/models/<id>.glb` (design Decision 10). The pipeline keeps every
 * named node, including the empty anchors, and compresses with meshopt (which also quantizes). Texture
 * compression stays out until a committed asset carries an image.
 */

export interface OptimizeReport {
  id: string;
  /** The written file, relative to the `twines/` folder, with forward slashes. */
  file: string;
  rawBytes: number;
  bytes: number;
  triangles: number;
}

/** The transforms, in place. `prune` keeps leaves so the anchor empties survive. */
export async function optimizeDocument(document: Document): Promise<void> {
  await MeshoptEncoder.ready;
  await document.transform(dedup(), prune({ keepLeaves: true }), weld(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
}

const rawPath = (twinesRoot: string, id: string) => join(twinesRoot, "tools", "blender", "out", `${id}.glb`);

async function createIo(): Promise<NodeIO> {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
}

export async function optimizeAsset(twinesRoot: string, id: string): Promise<OptimizeReport> {
  const source = rawPath(twinesRoot, id);
  if (!existsSync(source)) throw new Error(`no raw export at ${source}; run the Blender generator first`);
  const io = await createIo();
  const document = await io.readBinary(new Uint8Array(readFileSync(source)));
  await optimizeDocument(document);
  const modelsDir = join(twinesRoot, "public", "models");
  mkdirSync(modelsDir, { recursive: true });
  const binary = await io.writeBinary(document);
  writeFileSync(join(modelsDir, `${id}.glb`), binary);
  return { id, file: `public/models/${id}.glb`, rawBytes: statSync(source).size, bytes: binary.byteLength, triangles: trianglesOf(document) };
}

function rawIds(twinesRoot: string): string[] {
  const dir = join(twinesRoot, "tools", "blender", "out");
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(".glb")).map((name) => name.replace(/\.glb$/, "")).sort() : [];
}

/** Optimizes `ids` (every raw export when empty), one printed line per file; returns the exit code. */
export async function run(twinesRoot: string, ids: readonly string[], log: (line: string) => void = console.log): Promise<number> {
  let code = 0;
  for (const id of ids.length > 0 ? ids : rawIds(twinesRoot)) {
    try {
      const report = await optimizeAsset(twinesRoot, id);
      log(`${id}: ${report.rawBytes} bytes -> ${report.bytes} bytes, ${report.triangles} triangles`);
    } catch (error) {
      log(`${id}: ${error instanceof Error ? error.message : String(error)}`);
      code = 1;
    }
  }
  return code;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(await run(fileURLToPath(new URL("../../", import.meta.url)), process.argv.slice(2)));
}
