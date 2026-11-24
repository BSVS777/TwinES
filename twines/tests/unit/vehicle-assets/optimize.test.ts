import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { afterEach, describe, expect, it } from "vitest";
import { optimizeAsset, optimizeDocument, run } from "../../../scripts/assets/optimize";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { validAssemblyDocument, validShellDocument } from "../../support/glb-fixtures";

const ENGINE_BAY = MANIFEST.assemblies[0];
const names = (document: { getRoot: () => { listNodes: () => { getName: () => string }[] } }) =>
  document.getRoot().listNodes().map((node) => node.getName()).sort();

const writer = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const reader = () => new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });

let root: string | undefined;
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

/** A throw-away `twines/` folder with raw exports in `tools/blender/out`. */
async function repositoryWithRaw(files: Record<string, Parameters<typeof writer.writeBinary>[0]>): Promise<string> {
  root = mkdtempSync(join(tmpdir(), "twines-optimize-"));
  mkdirSync(join(root, "tools", "blender", "out"), { recursive: true });
  for (const [id, document] of Object.entries(files)) {
    writeFileSync(join(root, "tools", "blender", "out", `${id}.glb`), await writer.writeBinary(document));
  }
  return root;
}

describe("optimizeDocument", () => {
  it("keeps every named part node of an assembly", async () => {
    const document = validAssemblyDocument(ENGINE_BAY);
    const before = names(document);

    await optimizeDocument(document);

    expect(names(document)).toEqual(before);
    expect(before.filter((name) => name.startsWith("part-"))).toHaveLength(6);
  });

  it("keeps the empty anchor nodes of a shell", async () => {
    const document = validShellDocument();
    const anchors = names(document).filter((name) => name.startsWith("anchor-"));

    await optimizeDocument(document);

    expect(anchors).toHaveLength(5);
    expect(names(document).filter((name) => name.startsWith("anchor-"))).toEqual(anchors);
  });

  it("compresses with meshopt and quantization only, never Draco", async () => {
    const document = validAssemblyDocument(ENGINE_BAY);

    await optimizeDocument(document);

    const used = document.getRoot().listExtensionsUsed().map((extension) => extension.extensionName).sort();
    expect(used).toEqual(["EXT_meshopt_compression", "KHR_mesh_quantization"]);
  });
});

describe("optimizeAsset", () => {
  it("reads the raw export, writes the optimized file to public/models and reports bytes and triangles", async () => {
    const twines = await repositoryWithRaw({ "engine-bay": validAssemblyDocument(ENGINE_BAY) });

    const report = await optimizeAsset(twines, "engine-bay");

    expect(report).toMatchObject({ id: "engine-bay", file: "public/models/engine-bay.glb" });
    expect(report.triangles).toBe(12 * 7);
    expect(report.bytes).toBe(readFileSync(join(twines, "public", "models", "engine-bay.glb")).byteLength);
    const written = await reader().readBinary(new Uint8Array(readFileSync(join(twines, "public", "models", "engine-bay.glb"))));
    expect(names(written)).toEqual(names(validAssemblyDocument(ENGINE_BAY)));
  });

  it("names the missing raw export instead of failing with a stack trace", async () => {
    const twines = await repositoryWithRaw({});

    await expect(optimizeAsset(twines, "sedan-corolla")).rejects.toThrow(/tools[\\/]blender[\\/]out[\\/]sedan-corolla\.glb/);
  });
});

describe("run", () => {
  it("optimizes the ids it is given and prints one line per file", async () => {
    const twines = await repositoryWithRaw({ "engine-bay": validAssemblyDocument(ENGINE_BAY), "sedan-corolla": validShellDocument() });
    const lines: string[] = [];

    const code = await run(twines, ["engine-bay"], (line) => lines.push(line));

    expect(code).toBe(0);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^engine-bay: .+ bytes -> .+ bytes, 84 triangles$/);
    expect(existsSync(join(twines, "public", "models", "engine-bay.glb"))).toBe(true);
    expect(existsSync(join(twines, "public", "models", "sedan-corolla.glb"))).toBe(false);
  });

  it("optimizes every raw export when no id is given", async () => {
    const twines = await repositoryWithRaw({ "engine-bay": validAssemblyDocument(ENGINE_BAY), "sedan-corolla": validShellDocument() });
    const lines: string[] = [];

    expect(await run(twines, [], (line) => lines.push(line))).toBe(0);

    expect(lines.map((line) => line.split(":")[0])).toEqual(["engine-bay", "sedan-corolla"]);
  });

  it("exits 1 and says why when a raw export is missing", async () => {
    const twines = await repositoryWithRaw({});
    const lines: string[] = [];

    expect(await run(twines, ["wheel-brake"], (line) => lines.push(line))).toBe(1);

    expect(lines.join("\n")).toContain("wheel-brake");
  });
});
