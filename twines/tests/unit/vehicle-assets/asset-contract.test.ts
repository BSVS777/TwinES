import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkAssetContract, formatReport, loadContractInput, type ContractInput, type Violation } from "../../../scripts/assets/contract";
import { FIXTURE_MANIFEST, type FixtureInput, addMesh, addNode, validAssemblyDocument, validInput, validProvenance } from "../../support/glb-fixtures";
import { KHRDracoMeshCompression, KHRMaterialsClearcoat } from "@gltf-transform/extensions";
import type { Document, Node } from "@gltf-transform/core";

const TWINES_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const check = (input: ContractInput = validInput()): Violation[] => checkAssetContract(input);
const find = (document: Document, name: string): Node => {
  const node = document.getRoot().listNodes().find((candidate) => candidate.getName() === name);
  if (!node) throw new Error(`fixture node ${name} not found`);
  return node;
};
const glb = (input: FixtureInput, file: string) => input.glbs.get(file)!;
const rulesOf = (violations: Violation[]) => violations.map((violation) => `${violation.file} | ${violation.rule}`);

describe("a conforming repository", () => {
  it("ASSET-39 passes with no violation", () => {
    expect(check()).toEqual([]);
  });
});

describe("node contract", () => {
  it("ASSET-19 accepts the engine-bay assembly with exactly the 6 part nodes", () => {
    const input = validInput();
    const parts = glb(input, "engine-bay.glb").document.getRoot().listNodes().map((node) => node.getName()).filter((name) => name.startsWith("part-"));

    expect(parts.sort()).toEqual(["part-air-filter", "part-battery", "part-coolant", "part-engine-oil", "part-oil-filter", "part-spark-plugs"]);
    expect(check(input)).toEqual([]);
  });

  it("ASSET-19 reports a seventh part node in the engine-bay assembly", () => {
    const input = validInput();
    const document = glb(input, "engine-bay.glb").document;
    addNode(document, "part-wiper-fluid", find(document, "asm-engine-bay")).setMesh(addMesh(document, "part-wiper-fluid", { min: [0, 0, 0], max: [0.1, 0.1, 0.1] }));

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-23 unexpected node", detail: 'unexpected node "part-wiper-fluid"' }]);
  });

  it("ASSET-20 accepts the wheel-brake assembly with the tires and brake pads nodes", () => {
    const input = validInput();
    const names = glb(input, "wheel-brake.glb").document.getRoot().listNodes().map((node) => node.getName());

    expect(names).toEqual(expect.arrayContaining(["part-tires", "part-brake-pads"]));
    expect(check(input)).toEqual([]);
  });

  it("ASSET-20 reports a wheel-brake assembly that lost the brake pads", () => {
    const input = validInput();
    find(glb(input, "wheel-brake.glb").document, "part-brake-pads").dispose();

    expect(check(input)).toEqual([{ file: "wheel-brake.glb", rule: "ASSET-22 missing node", detail: 'missing node "part-brake-pads"' }]);
  });

  it("ASSET-21 accepts a shell with one fadeable root and the anchors the manifest declares", () => {
    const input = validInput();
    const names = glb(input, "sedan-corolla.glb").document.getRoot().listNodes().map((node) => node.getName());

    expect(names.filter((name) => name === "shell")).toHaveLength(1);
    expect(names.filter((name) => name.startsWith("anchor-"))).toHaveLength(5);
    expect(check(input)).toEqual([]);
  });

  it("ASSET-21 reports a shell with geometry outside the shell root, which could not fade as one object", () => {
    const input = validInput();
    const document = glb(input, "sedan-corolla.glb").document;
    addNode(document, "shell-spoiler").setMesh(addMesh(document, "shell-spoiler", { triangles: 1 }));

    expect(check(input)).toEqual([{ file: "sedan-corolla.glb", rule: "ASSET-21 shell root", detail: 'node "shell-spoiler" holds geometry outside the shell root' }]);
  });

  it("ASSET-21 reports a shell root that is not at the top of the scene", () => {
    const input = validInput();
    const document = glb(input, "sedan-corolla.glb").document;
    addNode(document, "shell-wrapper").addChild(find(document, "shell"));

    expect(check(input)).toEqual([{ file: "sedan-corolla.glb", rule: "ASSET-21 shell root", detail: 'the "shell" node must be a root of the scene' }]);
  });

  it("ASSET-21 reports an anchor whose transform differs from the manifest placement", () => {
    const input = validInput();
    find(glb(input, "sedan-corolla.glb").document, "anchor-wheel-brake-1").setTranslation([1.385, 0.32, -0.8]);
    find(glb(input, "sedan-corolla.glb").document, "anchor-wheel-brake-2").setRotation([0, 1, 0, 0]);
    find(glb(input, "sedan-corolla.glb").document, "anchor-engine-bay-0").setScale([2, 1, 1]);

    const violations = check(input);

    expect(violations.map((violation) => violation.rule)).toEqual(["ASSET-21 anchor transform", "ASSET-21 anchor transform", "ASSET-21 anchor transform"]);
    expect(violations.map((violation) => violation.detail)).toEqual([
      expect.stringContaining('"anchor-engine-bay-0" scale'),
      expect.stringContaining('"anchor-wheel-brake-1" position'),
      expect.stringContaining('"anchor-wheel-brake-2" rotation'),
    ]);
  });

  it("ASSET-21 accepts an anchor rotation written as the opposite quaternion, which is the same rotation", () => {
    const input = validInput();
    find(glb(input, "sedan-corolla.glb").document, "anchor-wheel-brake-1").setRotation([0, -1, 0, 0]);

    expect(check(input)).toEqual([]);
  });

  it("ASSET-22 names the file and the missing node", () => {
    const input = validInput();
    find(glb(input, "sedan-corolla.glb").document, "anchor-wheel-brake-3").dispose();
    find(glb(input, "engine-bay.glb").document, "part-battery").dispose();

    expect(check(input)).toEqual([
      { file: "sedan-corolla.glb", rule: "ASSET-22 missing node", detail: 'missing node "anchor-wheel-brake-3"' },
      { file: "engine-bay.glb", rule: "ASSET-22 missing node", detail: 'missing node "part-battery"' },
    ]);
  });

  it("ASSET-22 reports a missing shell root and a missing assembly root", () => {
    const input = validInput();
    find(glb(input, "sedan-corolla.glb").document, "shell").dispose();
    find(glb(input, "wheel-brake.glb").document, "asm-wheel-brake").dispose();

    const violations = check(input);

    expect(violations).toContainEqual({ file: "sedan-corolla.glb", rule: "ASSET-22 missing node", detail: 'missing node "shell"' });
    expect(violations).toContainEqual({ file: "wheel-brake.glb", rule: "ASSET-22 missing node", detail: 'missing node "asm-wheel-brake"' });
  });

  it("ASSET-23 names an unexpected node", () => {
    const input = validInput();
    addNode(glb(input, "sedan-corolla.glb").document, "Cube");

    expect(check(input)).toEqual([{ file: "sedan-corolla.glb", rule: "ASSET-23 unexpected node", detail: 'unexpected node "Cube"' }]);
  });

  it("ASSET-23 names a duplicated node name", () => {
    const input = validInput();
    const document = glb(input, "sedan-corolla.glb").document;
    addNode(document, "anchor-engine-bay-0");

    expect(check(input)).toContainEqual({ file: "sedan-corolla.glb", rule: "ASSET-23 duplicate node", detail: 'node name "anchor-engine-bay-0" is used 2 times' });
  });

  it("ASSET-23 names a node carrying a .001 style suffix", () => {
    const input = validInput();
    addNode(glb(input, "sedan-corolla.glb").document, "shell-body.001", find(glb(input, "sedan-corolla.glb").document, "shell"));

    expect(check(input)).toContainEqual({ file: "sedan-corolla.glb", rule: "ASSET-23 node suffix", detail: 'node "shell-body.001" carries an import or export suffix' });
  });

  it("ASSET-19 accepts detail nodes next to the parts and reports a part that holds two primitives", () => {
    const input = validInput();
    const document = glb(input, "engine-bay.glb").document;
    const mesh = find(document, "part-coolant").getMesh()!;
    mesh.addPrimitive(mesh.listPrimitives()[0].clone());

    expect(check(input)).toEqual([
      { file: "engine-bay.glb", rule: "ASSET-19 part geometry", detail: 'part node "part-coolant" must hold exactly one mesh with one primitive and no children' },
    ]);
  });

  it("ASSET-19 reports a part that holds no mesh, and a part that has a child node", () => {
    const input = validInput();
    const document = glb(input, "engine-bay.glb").document;
    find(document, "part-battery").setMesh(null);
    addNode(document, "detail-extra", find(document, "part-oil-filter"));

    expect(check(input)).toEqual([
      { file: "engine-bay.glb", rule: "ASSET-19 part geometry", detail: 'part node "part-oil-filter" must hold exactly one mesh with one primitive and no children' },
      { file: "engine-bay.glb", rule: "ASSET-19 part geometry", detail: 'part node "part-battery" must hold exactly one mesh with one primitive and no children' },
      { file: "engine-bay.glb", rule: "ASSET-23 unexpected node", detail: 'unexpected node "detail-extra"' },
    ]);
  });

  it("ASSET-20 labels the part geometry rule of the wheel-brake assembly with its own scenario", () => {
    const input = validInput();
    find(glb(input, "wheel-brake.glb").document, "part-tires").setMesh(null);

    expect(check(input).map((violation) => violation.rule)).toContain("ASSET-20 part geometry");
  });
});

describe("budgets", () => {
  const withShell = (triangles: number, bytes: number) => {
    const input = validInput();
    const document = glb(input, "sedan-corolla.glb").document;
    find(document, "shell-body").setMesh(addMesh(document, "shell-body-budget", { triangles }));
    input.glbs.set("sedan-corolla.glb", { bytes, document });
    return input;
  };

  it("ASSET-24 passes a shell with 80,000 triangles and 2.0 MB", () => {
    expect(check(withShell(80_000, 2_000_000))).toEqual([]);
  });

  it("ASSET-24 passes a shell exactly at both limits", () => {
    expect(check(withShell(100_000, 2_500_000))).toEqual([]);
  });

  it("ASSET-25 reports 100,001 triangles with the limit", () => {
    expect(check(withShell(100_001, 40_000))).toEqual([{ file: "sedan-corolla.glb", rule: "ASSET-25 triangles", detail: "100001 > 100000 triangles" }]);
  });

  it("ASSET-25 counts triangles from the index count divided by 3 and ignores other primitive modes", () => {
    const input = withShell(3, 40_000);
    const document = glb(input, "sedan-corolla.glb").document;
    const lines = addMesh(document, "shell-lines", { triangles: 200_000 });
    lines.listPrimitives()[0].setMode(1);
    addNode(document, "shell-lines", find(document, "shell")).setMesh(lines);

    expect(check(input)).toEqual([]);
  });

  it("ASSET-25 counts the vertices of a primitive with no index buffer", () => {
    const input = withShell(80_000, 40_000);
    const document = glb(input, "sedan-corolla.glb").document;
    const mesh = addMesh(document, "shell-unindexed", { triangles: 1 });
    const [primitive] = mesh.listPrimitives();
    primitive.setIndices(null);
    primitive.getAttribute("POSITION")!.setArray(new Float32Array(3 * 3 * 40_000));
    addNode(document, "shell-unindexed", find(document, "shell")).setMesh(mesh);

    expect(check(input)).toEqual([{ file: "sedan-corolla.glb", rule: "ASSET-25 triangles", detail: "120000 > 100000 triangles" }]);
  });

  it("ASSET-26 reports a shell over 2.5 MB with the size and the limit", () => {
    expect(check(withShell(1000, 2_500_001))).toEqual([{ file: "sedan-corolla.glb", rule: "ASSET-26 shell size", detail: "2500001 > 2500000 bytes" }]);
  });

  it("ASSET-27 reports an assembly over 1 MB with the size and the limit", () => {
    const input = validInput();
    input.glbs.set("engine-bay.glb", { ...glb(input, "engine-bay.glb"), bytes: 1_000_001 });

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-27 assembly size", detail: "1000001 > 1000000 bytes" }]);
  });

  it("ASSET-27 does not apply the triangle budget to an assembly", () => {
    const input = validInput();
    const document = glb(input, "wheel-brake.glb").document;
    find(document, "part-tires").setMesh(addMesh(document, "part-tires", { triangles: 150_000 }));

    expect(rulesOf(check(input)).some((line) => line.includes("triangles"))).toBe(false);
  });
});

describe("extensions", () => {
  it("ASSET-28 names an unsupported extension", () => {
    const input = validInput();
    glb(input, "wheel-brake.glb").document.createExtension(KHRMaterialsClearcoat);

    expect(check(input)).toEqual([{ file: "wheel-brake.glb", rule: "ASSET-28 extension", detail: "KHR_materials_clearcoat is not on the allow-list" }]);
  });

  it("ASSET-28 rejects Draco and says why", () => {
    const input = validInput();
    glb(input, "sedan-corolla.glb").document.createExtension(KHRDracoMeshCompression);

    const [violation] = check(input);

    expect(violation).toMatchObject({ file: "sedan-corolla.glb", rule: "ASSET-28 extension" });
    expect(violation.detail).toContain("KHR_draco_mesh_compression");
    expect(violation.detail).toContain("Draco decoder");
  });
});

describe("names", () => {
  it.each([
    ["node", (document: Document) => addNode(document, "shell-toyota", find(document, "shell"))],
    ["mesh", (document: Document) => { find(document, "shell-body").getMesh()!.setName("corolla-body"); }],
    ["material", (document: Document) => { document.getRoot().listMaterials()[0].setName("Honda paint"); }],
    ["texture", (document: Document) => { document.createTexture("hyundai-badge").setImage(new Uint8Array([1])).setMimeType("image/png"); }],
  ] as const)("ASSET-29 names the file and the %s name that contains a brand", (kind, apply) => {
    const input = validInput();
    apply(glb(input, "sedan-corolla.glb").document);

    const violations = check(input).filter((violation) => violation.rule === "ASSET-29 brand name");

    expect(violations).toHaveLength(1);
    expect(violations[0].file).toBe("sedan-corolla.glb");
    expect(violations[0].detail).toContain(`${kind} name`);
  });

  it("ASSET-29 finds make and model names of the manifest and of the manufacturer list, and nothing inside another word", () => {
    const input = validInput();
    const document = glb(input, "engine-bay.glb").document;
    addNode(document, "detail-ferrari", find(document, "asm-engine-bay"));
    addNode(document, "detail-corollary", find(document, "asm-engine-bay"));

    const details = check(input).filter((violation) => violation.rule === "ASSET-29 brand name").map((violation) => violation.detail);

    expect(details).toEqual(['node name "detail-ferrari" contains "ferrari"']);
  });
});

describe("images and provenance", () => {
  const withTexture = (input: FixtureInput, file = "sedan-corolla.glb") => {
    glb(input, file).document.createTexture("grain").setImage(new Uint8Array([1, 2, 3])).setMimeType("image/png");
  };

  it("ASSET-30 reports a texture that the provenance record does not list", () => {
    const input = validInput();
    withTexture(input);

    expect(check(input)).toEqual([{ file: "sedan-corolla.glb", rule: "ASSET-30 unlisted image", detail: 'texture "grain" is not listed in the provenance record' }]);
  });

  it("ASSET-30 accepts a texture listed with its source and licence", () => {
    const input = validInput();
    withTexture(input);
    input.provenance = input.provenance.map((entry) => (entry.file === "sedan-corolla.glb" ? { ...entry, images: [{ name: "grain", source: "tools/blender/twines_gen/materials.py", licence: "project-original" }] } : entry));

    expect(check(input)).toEqual([]);
  });

  it("ASSET-30 reports a listed texture without a source or a licence", () => {
    const input = validInput();
    withTexture(input);
    input.provenance = input.provenance.map((entry) => (entry.file === "sedan-corolla.glb" ? { ...entry, images: [{ name: "grain", source: "", licence: "" }] } : entry));

    expect(check(input)).toEqual([{ file: "sedan-corolla.glb", rule: "ASSET-30 image record", detail: 'image "grain" needs a source and a licence' }]);
  });

  it("ASSET-31 reports a record without the no-logos declaration", () => {
    const input = validInput();
    input.provenance = input.provenance.map((entry) => (entry.file === "engine-bay.glb" ? ({ ...entry, noLogosBadgesOrBrandNames: false } as never) : entry));

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-31 no-logos declaration", detail: "noLogosBadgesOrBrandNames must be true" }]);
  });

  it("ASSET-32 accepts a complete record, and names every missing field of an incomplete one", () => {
    const input = validInput();
    input.provenance = input.provenance.map((entry) =>
      entry.file === "wheel-brake.glb"
        ? ({ ...entry, licence: undefined, producedOn: "yesterday", tool: { blender: "", optimizer: "x" }, origin: { kind: "generator", generator: "", generatorVersion: "1.0.0", preset: "sedan-corolla" } } as never)
        : entry,
    );

    expect(check(input)).toEqual([
      { file: "wheel-brake.glb", rule: "ASSET-32 incomplete record", detail: "missing or invalid: origin.generator, licence, tool.blender, producedOn" },
    ]);
  });

  it("ASSET-32 checks the origin of a third-party record", () => {
    const input = validInput();
    input.provenance = input.provenance.map((entry) =>
      entry.file === "engine-bay.glb" ? ({ ...entry, origin: { kind: "third-party", author: "", url: "https://example.org/x", title: "Engine" }, licence: "CC0-1.0" } as never) : entry,
    );

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-32 incomplete record", detail: "missing or invalid: origin.author" }]);
  });

  it("ASSET-33 names a GLB that has no entry", () => {
    const input = validInput();
    input.provenance = input.provenance.filter((entry) => entry.file !== "engine-bay.glb");

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-33 missing record", detail: "no provenance entry for this GLB" }]);
  });

  it("ASSET-33 names an entry whose GLB does not exist", () => {
    const input = validInput();
    input.provenance = [...input.provenance, validProvenance("suv-tucson.glb", "sedan-corolla")];

    expect(check(input)).toEqual([{ file: "suv-tucson.glb", rule: "ASSET-33 orphan record", detail: "the provenance entry names a GLB that does not exist" }]);
  });

  it("ASSET-33 reports two entries for one GLB", () => {
    const input = validInput();
    input.provenance = [...input.provenance, validProvenance("engine-bay.glb", "sedan-corolla")];

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-33 duplicate record", detail: "2 provenance entries name this GLB" }]);
  });

  it("ASSET-34 reports a licence outside the allow-list", () => {
    const input = validInput();
    input.provenance = input.provenance.map((entry) => (entry.file === "engine-bay.glb" ? ({ ...entry, licence: "CC-BY-4.0" } as never) : entry));

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-34 licence", detail: 'licence "CC-BY-4.0" is not on the allow-list (project-original, CC0-1.0)' }]);
  });

  it("ASSET-34 accepts a third-party entry under CC0", () => {
    const input = validInput();
    input.provenance = input.provenance.map((entry) =>
      entry.file === "engine-bay.glb" ? { ...entry, origin: { kind: "third-party", author: "A. Author", url: "https://example.org/engine", title: "Engine" }, licence: "CC0-1.0" } : entry,
    );

    expect(check(input)).toEqual([]);
  });

  it("ASSET-34 reports an entry that comes from a paid service", () => {
    const input = validInput();
    input.provenance = input.provenance.map((entry) => (entry.file === "engine-bay.glb" ? ({ ...entry, paidService: true } as never) : entry));

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-34 paid service", detail: "paidService must be false" }]);
  });

  it("ASSET-35 reports a generated asset whose preset has no file", () => {
    const input = validInput();
    input.provenance = input.provenance.map((entry) => (entry.file === "engine-bay.glb" ? validProvenance("engine-bay.glb", "no-such-preset") : entry));

    expect(check(input)).toEqual([{ file: "engine-bay.glb", rule: "ASSET-35 preset", detail: 'preset "no-such-preset" has no file in tools/blender/presets' }]);
  });
});

describe("manifest measures", () => {
  it("reports an assembly whose measured bounds differ from the manifest, with the measured values", () => {
    const input = validInput();
    const document = glb(input, "engine-bay.glb").document;
    find(document, "detail-hull").setMesh(addMesh(document, "detail-hull-big", { min: [-0.45, -0.23, -0.522], max: [0.6, 0.25, 0.522] }));

    expect(check(input)).toEqual([
      { file: "engine-bay.glb", rule: "contract assembly bounds", detail: "measured max [0.6, 0.25, 0.522] differs from the manifest [0.49, 0.25, 0.522]" },
    ]);
  });

  it("reports a part whose measured anchor differs from the manifest, with the measured value", () => {
    const input = validInput();
    const document = glb(input, "wheel-brake.glb").document;
    find(document, "part-tires").setMesh(addMesh(document, "part-tires", { min: [0.2, 0.2, -0.05], max: [0.3, 0.3, 0.05] }));

    expect(check(input)).toEqual([{ file: "wheel-brake.glb", rule: "contract part anchor", detail: 'part "tires" measured anchor [0.25, 0.3, 0] differs from the manifest [0, 0.32, 0]' }]);
  });

  it("reports two parts whose measured anchors are closer than the hotspot separation, naming both", () => {
    const input = validInput();
    const document = glb(input, "wheel-brake.glb").document;
    find(document, "part-brake-pads").setMesh(addMesh(document, "part-brake-pads", { min: [-0.05, 0.22, -0.05], max: [0.05, 0.32, 0.05] }));

    expect(check(input)).toContainEqual({
      file: "wheel-brake.glb",
      rule: "contract part separation",
      detail: 'parts "tires" and "brake-pads" have anchors 0 m apart; their hotspots need at least 0.15 m so each can be clicked',
    });
  });

  it("accepts two part anchors exactly at the minimum separation", () => {
    const input = validInput();
    const document = glb(input, "wheel-brake.glb").document;
    find(document, "part-brake-pads").setMesh(addMesh(document, "part-brake-pads", { min: [0.1, 0.22, -0.05], max: [0.2, 0.32, 0.05] }));

    expect(check(input).filter((violation) => violation.rule === "contract part separation")).toEqual([]);
  });

  it("accepts a difference inside the tolerance", () => {
    const input = validInput();
    const document = glb(input, "wheel-brake.glb").document;
    find(document, "part-tires").setMesh(addMesh(document, "part-tires", { min: [-0.05, 0.225, -0.05], max: [0.05, 0.325, 0.05] }));

    expect(check(input)).toEqual([]);
  });
});

describe("manifest files", () => {
  it("ASSET-06 reports a file the manifest names that is not in the served models folder", () => {
    const input = validInput();
    input.glbs.delete("sedan-corolla.glb");
    input.provenance = input.provenance.filter((entry) => entry.file !== "sedan-corolla.glb");

    expect(check(input)).toEqual([{ file: "/models/sedan-corolla.glb", rule: "ASSET-06 missing file", detail: "named by the manifest but not found in public/models" }]);
  });

  it("ASSET-06 expects the assembly files once the manifest has a shell, and not before", () => {
    const input = validInput();
    input.glbs.delete("engine-bay.glb");
    input.provenance = input.provenance.filter((entry) => entry.file !== "engine-bay.glb");
    expect(check(input).map((violation) => violation.rule)).toEqual(["ASSET-06 missing file"]);

    const noShells: ContractInput = { ...input, manifest: { ...input.manifest, shells: [] }, glbs: new Map(), provenance: [] };
    expect(check(noShells)).toEqual([]);
  });

  it("checks a GLB the manifest does not name for names, extensions and images, but not for budgets", () => {
    const input = validInput();
    const stray = validAssemblyDocument(input.manifest.assemblies[0]);
    addNode(stray, "detail-bmw", find(stray, "asm-engine-bay"));
    input.glbs.set("stray.glb", { bytes: 9_000_000, document: stray });
    input.provenance = [...input.provenance, validProvenance("stray.glb", "sedan-corolla")];

    expect(check(input)).toEqual([{ file: "stray.glb", rule: "ASSET-29 brand name", detail: 'node name "detail-bmw" contains "bmw"' }]);
  });

  it("reports a GLB that could not be read, with the reason", () => {
    const input = validInput();
    input.unreadable = new Map([["broken.glb", "invalid GLB header"]]);
    input.provenance = [...input.provenance, validProvenance("broken.glb", "sedan-corolla")];

    expect(check(input)).toEqual([{ file: "broken.glb", rule: "GLB unreadable", detail: "invalid GLB header" }]);
  });
});

describe(".gitignore", () => {
  it("ASSET-37 accepts a rule for the raw export folder, in any of the usual spellings", () => {
    for (const rule of ["twines/tools/blender/out/", "/twines/tools/blender/out", "twines/tools/blender/", "twines/", "out/", "**/out/", "twines/tools/**/out/"]) {
      expect(check({ ...validInput(), gitignore: `# comment\n${rule}\n` }), rule).toEqual([]);
    }
  });

  it("ASSET-37 reports a repository that does not ignore the raw export folder", () => {
    for (const gitignore of ["node_modules/\n", "", "# twines/tools/blender/out/\n", "twines/tools/blender/out/\n!twines/tools/blender/out/\n", "twines/tools/blender/output/\n"]) {
      expect(check({ ...validInput(), gitignore }), JSON.stringify(gitignore)).toEqual([
        { file: ".gitignore", rule: "ASSET-37 raw exports", detail: "no rule ignores twines/tools/blender/out/" },
      ]);
    }
  });
});

describe("one run", () => {
  it("ASSET-40 reports an oversized GLB and a GLB with a missing node together, each with its file and rule", () => {
    const input = validInput();
    input.glbs.set("sedan-corolla.glb", { ...glb(input, "sedan-corolla.glb"), bytes: 2_600_000 });
    find(glb(input, "wheel-brake.glb").document, "part-brake-pads").dispose();

    const violations = check(input);

    expect(violations).toEqual([
      { file: "sedan-corolla.glb", rule: "ASSET-26 shell size", detail: "2600000 > 2500000 bytes" },
      { file: "wheel-brake.glb", rule: "ASSET-22 missing node", detail: 'missing node "part-brake-pads"' },
    ]);
  });

  it("formats a clean run as a list of the files that were checked", () => {
    const report = formatReport(["engine-bay.glb", "sedan-corolla.glb"], []);

    expect(report).toContain("engine-bay.glb");
    expect(report).toContain("sedan-corolla.glb");
    expect(report).toContain("2 files checked, no violations");
  });

  it("formats every violation with its file, rule and detail", () => {
    const report = formatReport(["a.glb"], [{ file: "a.glb", rule: "ASSET-25 triangles", detail: "100001 > 100000 triangles" }, { file: "b.glb", rule: "ASSET-22 missing node", detail: 'missing node "shell"' }]);

    expect(report).toContain("a.glb | ASSET-25 triangles | 100001 > 100000 triangles");
    expect(report).toContain('b.glb | ASSET-22 missing node | missing node "shell"');
    expect(report).toContain("2 violations in 1 file checked");
    expect(formatReport(["a.glb"], [{ file: "a.glb", rule: "r", detail: "d" }])).toContain("1 violation in 1 file checked");
  });
});

describe("the committed repository", () => {
  it("ASSET-39 passes the contract and reports the files it checked", async () => {
    const input = await loadContractInput(TWINES_ROOT);

    const violations = checkAssetContract(input);

    expect(violations, formatReport([...input.glbs.keys()], violations)).toEqual([]);
    const committed = existsSync(`${TWINES_ROOT}public/models`) ? readdirSync(`${TWINES_ROOT}public/models`).filter((name) => name.endsWith(".glb")) : [];
    expect([...input.glbs.keys()].sort()).toEqual(committed.sort());
  });

  it("ASSET-06 finds every file the manifest names (vacuous until the first shell lands)", async () => {
    const input = await loadContractInput(TWINES_ROOT);

    expect(checkAssetContract(input).filter((violation) => violation.rule === "ASSET-06 missing file")).toEqual([]);
  });

  it("ASSET-37 finds the ignore rule for the raw export folder in the repository .gitignore", () => {
    const gitignore = readFileSync(`${TWINES_ROOT}../.gitignore`, "utf8");

    expect(checkAssetContract({ ...validInput(), gitignore })).toEqual([]);
  });

  it("ASSET-41 runs inside the standard test run, with no Blender, no browser and no graphics context", () => {
    const config = readFileSync(`${TWINES_ROOT}vitest.config.ts`, "utf8");
    const scripts = JSON.parse(readFileSync(`${TWINES_ROOT}package.json`, "utf8")).scripts as Record<string, string>;

    expect(import.meta.url).toContain("/tests/unit/");
    expect(config).toContain('include: ["tests/unit/**/*.test.ts"]');
    expect(scripts.test).toBe("vitest run");
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");
    expect(typeof WebGLRenderingContext).toBe("undefined");
  });
});

describe("loadContractInput", () => {
  it("reads the manifest, the GLBs, the provenance record, the presets and the .gitignore from a repository folder", async () => {
    const { loadFixtureRepository } = await import("../../support/contract-repository");
    const repository = await loadFixtureRepository();
    try {
      const input = await loadContractInput(repository.twinesRoot, FIXTURE_MANIFEST);

      expect([...input.glbs.keys()].sort()).toEqual(["engine-bay.glb", "sedan-corolla.glb", "wheel-brake.glb"]);
      expect(input.provenance.map((entry) => entry.file).sort()).toEqual(["engine-bay.glb", "sedan-corolla.glb", "wheel-brake.glb"]);
      expect(input.presetIds).toEqual(["sedan-corolla"]);
      expect(input.gitignore).toContain("twines/tools/blender/out/");
      expect(input.glbs.get("sedan-corolla.glb")!.bytes).toBeGreaterThan(0);
      expect(input.unreadable.size).toBe(0);
      expect(input.glbs.get("sedan-corolla.glb")!.document.getRoot().listExtensionsUsed().map((extension) => extension.extensionName)).toContain("EXT_meshopt_compression");
      expect(checkAssetContract(input)).toEqual([]);
    } finally {
      repository.cleanup();
    }
  });
});
