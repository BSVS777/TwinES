import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { NodeIO, type Document, type Node } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { getBounds } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";
import { ALLOWED_EXTENSIONS, ASSEMBLY_BYTE_BUDGET, MIN_PART_ANCHOR_SEPARATION, SHELL_BYTE_BUDGET, TRIANGLE_BUDGET } from "../../src/components/vehicle-health/assets/budgets";
import { MANIFEST } from "../../src/components/vehicle-health/assets/manifest";
import type { AssemblyAsset, ShellAsset, VehicleAssetManifest } from "../../src/components/vehicle-health/assets/types";

/**
 * The asset contract, checked in Node with no browser, no WebGL and no Blender: node names, triangle
 * count, size, extensions, names, provenance and manifest measures of every committed GLB. One run
 * reports every violation, each with its file and rule (ASSET-40).
 */

export interface Violation {
  file: string;
  /** The scenario it enforces and a short name, for example "ASSET-25 triangles". */
  rule: string;
  detail: string;
}

type Vec3 = readonly [number, number, number];

export interface ProvenanceEntry {
  /** "sedan-corolla.glb" */
  file: string;
  origin:
    | { kind: "generator"; generator: string; generatorVersion: string; preset: string }
    | { kind: "third-party"; author: string; url: string; title: string };
  licence: "project-original" | "CC0-1.0";
  /** The Blender version and the optimizer with its version. */
  tool: { blender: string; optimizer: string };
  /** YYYY-MM-DD */
  producedOn: string;
  paidService: false;
  noLogosBadgesOrBrandNames: true;
  images: readonly { name: string; source: string; licence: string }[];
}

export interface ContractInput {
  manifest: VehicleAssetManifest;
  provenance: readonly ProvenanceEntry[];
  /** The ids of the preset files in `tools/blender/presets`. */
  presetIds: readonly string[];
  /** The committed GLBs by file name ("engine-bay.glb"). */
  glbs: ReadonlyMap<string, { bytes: number; document: Document }>;
  /** GLBs that exist but could not be read, with the reason. */
  unreadable: ReadonlyMap<string, string>;
  /** The text of the repository `.gitignore`. */
  gitignore: string;
}

/** Tolerances: anchors and shell placements 1e-3, assembly bounds and part anchors 1e-2 (meters). */
const PLACEMENT_TOLERANCE = 1e-3;
const MEASURE_TOLERANCE = 1e-2;
const LICENCES = ["project-original", "CC0-1.0"];
const RAW_EXPORTS_PATH = "twines/tools/blender/out";

/** Manufacturers named by common cars; words that are also plain English (ram, mini, smart) are left out. */
const MANUFACTURERS = [
  "toyota", "honda", "hyundai", "nissan", "kia", "ford", "chevrolet", "volkswagen", "bmw", "mercedes", "audi", "mazda",
  "subaru", "suzuki", "mitsubishi", "peugeot", "renault", "citroen", "fiat", "volvo", "tesla", "jeep", "dodge", "lexus",
  "acura", "infiniti", "porsche", "ferrari", "lamborghini", "land rover", "jaguar", "seat", "skoda", "opel", "byd",
  "chery", "geely", "isuzu", "daihatsu",
];

const fileOf = (url: string) => basename(url);
const round = (value: number) => Number(value.toFixed(3));
const show = (vector: readonly number[]) => `[${vector.map(round).join(", ")}]`;
const differs = (a: readonly number[], b: readonly number[], tolerance: number) => a.some((value, axis) => Math.abs(value - b[axis]) > tolerance);

/** A quaternion for Euler XYZ angles in the three.js order. */
function quaternionOf([x, y, z]: Vec3): [number, number, number, number] {
  const [c1, c2, c3] = [Math.cos(x / 2), Math.cos(y / 2), Math.cos(z / 2)];
  const [s1, s2, s3] = [Math.sin(x / 2), Math.sin(y / 2), Math.sin(z / 2)];
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
}

/** A pair of quaternions is the same rotation when equal, or equal with every sign flipped. */
function sameRotation(a: readonly number[], b: readonly number[]): boolean {
  return !differs(a, b, PLACEMENT_TOLERANCE) || !differs(a, b.map((value) => -value), PLACEMENT_TOLERANCE);
}

const nodesOf = (document: Document) => document.getRoot().listNodes();
const named = (document: Document, name: string) => nodesOf(document).filter((node) => node.getName() === name);

export function trianglesOf(document: Document): number {
  let total = 0;
  for (const node of nodesOf(document)) {
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      if (primitive.getMode() !== 4) continue;
      const indices = primitive.getIndices();
      total += Math.floor((indices ? indices.getCount() : (primitive.getAttribute("POSITION")?.getCount() ?? 0)) / 3);
    }
  }
  return total;
}

/** Duplicated names and import or export suffixes such as ".001". */
function nameHygiene(file: string, document: Document): Violation[] {
  const counts = new Map<string, number>();
  for (const node of nodesOf(document)) counts.set(node.getName(), (counts.get(node.getName()) ?? 0) + 1);
  const violations: Violation[] = [];
  for (const [name, count] of counts) {
    if (count > 1) violations.push({ file, rule: "ASSET-23 duplicate node", detail: `node name "${name}" is used ${count} times` });
    if (/\.\d{3,}$/.test(name)) violations.push({ file, rule: "ASSET-23 node suffix", detail: `node "${name}" carries an import or export suffix` });
  }
  return violations;
}

function missing(file: string, document: Document, expected: readonly string[]): Violation[] {
  return expected.filter((name) => named(document, name).length === 0).map((name) => ({ file, rule: "ASSET-22 missing node", detail: `missing node "${name}"` }));
}

function unexpected(file: string, document: Document, allowed: (node: Node) => boolean): Violation[] {
  return nodesOf(document).filter((node) => !allowed(node)).map((node) => ({ file, rule: "ASSET-23 unexpected node", detail: `unexpected node "${node.getName()}"` }));
}

function checkShellNodes(file: string, document: Document, shell: ShellAsset): Violation[] {
  const anchors = Object.entries(shell.placements).flatMap(([assembly, transforms]) => transforms.map((placement, index) => ({ name: `anchor-${assembly}-${index}`, placement })));
  const names = new Set(["shell", ...anchors.map((anchor) => anchor.name)]);
  const violations: Violation[] = [];
  const [root] = named(document, "shell");
  if (root && root.getParentNode() !== null) violations.push({ file, rule: "ASSET-21 shell root", detail: 'the "shell" node must be a root of the scene' });
  violations.push(...missing(file, document, [...names]));
  const inside = (node: Node): boolean => node === root || (node.getParentNode() !== null && inside(node.getParentNode() as Node));
  for (const node of nodesOf(document)) {
    if (node.getMesh() && !inside(node)) violations.push({ file, rule: "ASSET-21 shell root", detail: `node "${node.getName()}" holds geometry outside the shell root` });
  }
  violations.push(...unexpected(file, document, (node) => names.has(node.getName()) || node.getName().startsWith("shell-")));
  for (const { name, placement } of anchors) {
    const [anchor] = named(document, name);
    if (!anchor) continue;
    const checks: [string, readonly number[], readonly number[], boolean][] = [
      ["position", anchor.getTranslation(), placement.position, differs(anchor.getTranslation(), placement.position, PLACEMENT_TOLERANCE)],
      ["rotation", anchor.getRotation(), quaternionOf(placement.rotation), !sameRotation(anchor.getRotation(), quaternionOf(placement.rotation))],
      ["scale", anchor.getScale(), placement.scale, differs(anchor.getScale(), placement.scale, PLACEMENT_TOLERANCE)],
    ];
    for (const [what, measured, wanted] of checks.filter((check) => check[3])) {
      violations.push({ file, rule: "ASSET-21 anchor transform", detail: `node "${name}" ${what} ${show(measured)} differs from the manifest ${show(wanted)}` });
    }
  }
  return [...violations, ...nameHygiene(file, document)];
}

/** The scenario that describes an assembly's parts: ASSET-19 for the engine bay, ASSET-20 for the wheel and brake. */
const partRule = (assembly: AssemblyAsset) => `${assembly.id === "wheel-brake" ? "ASSET-20" : "ASSET-19"} part geometry`;

/** The top of a node's bounding box, centered on x and z: where a hotspot sits. */
function anchorOf(node: Node): Vec3 {
  const { min, max } = getBounds(node);
  return [(min[0] + max[0]) / 2, max[1], (min[2] + max[2]) / 2];
}

/**
 * The pairs of parts whose anchors are closer than `MIN_PART_ANCHOR_SEPARATION`: their hotspots would
 * overlap and the one underneath could not be clicked. One sentence per pair, in the order given.
 */
export function crowdedPairs(anchors: ReadonlyArray<readonly [string, Vec3]>): string[] {
  const problems: string[] = [];
  anchors.forEach(([first, a], index) => {
    for (const [second, b] of anchors.slice(index + 1)) {
      const distance = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (distance < MIN_PART_ANCHOR_SEPARATION - 1e-9) {
        problems.push(`parts "${first}" and "${second}" have anchors ${round(distance)} m apart; their hotspots need at least ${MIN_PART_ANCHOR_SEPARATION} m so each can be clicked`);
      }
    }
  });
  return problems;
}

function checkMeasures(file: string, document: Document, assembly: AssemblyAsset, root: Node): Violation[] {
  const violations: Violation[] = [];
  const bounds = getBounds(root);
  for (const side of ["min", "max"] as const) {
    if (differs(bounds[side], assembly.bounds[side], MEASURE_TOLERANCE)) {
      violations.push({ file, rule: "contract assembly bounds", detail: `measured ${side} ${show(bounds[side])} differs from the manifest ${show(assembly.bounds[side])}` });
    }
  }
  const measuredAnchors: Array<readonly [string, Vec3]> = [];
  for (const [partId, entry] of Object.entries(assembly.parts)) {
    const [node] = named(document, entry.node);
    if (!node?.getMesh()) continue;
    const measured = anchorOf(node);
    measuredAnchors.push([partId, measured]);
    if (differs(measured, entry.anchor, MEASURE_TOLERANCE)) {
      violations.push({ file, rule: "contract part anchor", detail: `part "${partId}" measured anchor ${show(measured)} differs from the manifest ${show(entry.anchor)}` });
    }
  }
  for (const detail of crowdedPairs(measuredAnchors)) violations.push({ file, rule: "contract part separation", detail });
  return violations;
}

function checkAssemblyNodes(file: string, document: Document, assembly: AssemblyAsset): Violation[] {
  const parts: string[] = Object.values(assembly.parts).map((entry) => entry.node);
  const [root] = named(document, assembly.root);
  const violations: Violation[] = missing(file, document, [assembly.root, ...parts]);
  for (const name of parts) {
    const [part] = named(document, name);
    const mesh = part?.getMesh();
    if (part && (!mesh || mesh.listPrimitives().length !== 1 || part.listChildren().length > 0)) {
      violations.push({ file, rule: partRule(assembly), detail: `part node "${name}" must hold exactly one mesh with one primitive and no children` });
    }
  }
  const allowed = (node: Node) => node === root || (node.getParentNode() === root && (parts.includes(node.getName()) || node.getName().startsWith("detail-")));
  violations.push(...unexpected(file, document, allowed));
  if (root) violations.push(...checkMeasures(file, document, assembly, root));
  return [...violations, ...nameHygiene(file, document)];
}

/** Whether `term` appears in `name` as a whole word, so "fit" is not found inside "fitting". */
const containsWord = (name: string, term: string) => new RegExp(`(^|[^a-z0-9])${term.replace(/ /g, "[^a-z0-9]+")}([^a-z0-9]|$)`).test(name.toLowerCase());

function brandTerms(manifest: VehicleAssetManifest): string[] {
  const own = manifest.shells.flatMap(({ match }) => (match.kind === "specific" ? [match.make, match.model] : [])).map((value) => value.trim().replace(/\s+/g, " ").toLowerCase());
  return [...new Set([...own, ...MANUFACTURERS])];
}

function checkNames(file: string, document: Document, terms: readonly string[]): Violation[] {
  const root = document.getRoot();
  const kinds: [string, string[]][] = [
    ["node", root.listNodes().map((node) => node.getName())],
    ["mesh", root.listMeshes().map((mesh) => mesh.getName())],
    ["material", root.listMaterials().map((material) => material.getName())],
    ["texture", root.listTextures().map((texture) => texture.getName())],
  ];
  return kinds.flatMap(([kind, names]) =>
    names.flatMap((name) => terms.filter((term) => containsWord(name, term)).map((term) => ({ file, rule: "ASSET-29 brand name", detail: `${kind} name "${name}" contains "${term}"` }))),
  );
}

function checkExtensions(file: string, document: Document): Violation[] {
  return document.getRoot().listExtensionsUsed().map((extension) => extension.extensionName).filter((name) => !ALLOWED_EXTENSIONS.includes(name)).map((name) => ({
    file,
    rule: "ASSET-28 extension",
    detail: name === "KHR_draco_mesh_compression" ? `${name} is not supported: the loader never configures a Draco decoder` : `${name} is not on the allow-list`,
  }));
}

function checkImages(file: string, document: Document, entry: ProvenanceEntry | undefined): Violation[] {
  const listed = new Map((entry?.images ?? []).map((image) => [image.name, image]));
  const violations: Violation[] = [];
  for (const texture of document.getRoot().listTextures()) {
    const record = listed.get(texture.getName());
    if (!record) violations.push({ file, rule: "ASSET-30 unlisted image", detail: `texture "${texture.getName()}" is not listed in the provenance record` });
    else if (!record.source.trim() || !record.licence.trim()) violations.push({ file, rule: "ASSET-30 image record", detail: `image "${record.name}" needs a source and a licence` });
  }
  return violations;
}

function checkBudgets(file: string, document: Document, bytes: number, shell: ShellAsset | undefined, assembly: AssemblyAsset | undefined): Violation[] {
  if (shell) {
    const triangles = trianglesOf(document);
    return [
      ...(triangles > TRIANGLE_BUDGET ? [{ file, rule: "ASSET-25 triangles", detail: `${triangles} > ${TRIANGLE_BUDGET} triangles` }] : []),
      ...(bytes > SHELL_BYTE_BUDGET ? [{ file, rule: "ASSET-26 shell size", detail: `${bytes} > ${SHELL_BYTE_BUDGET} bytes` }] : []),
    ];
  }
  return assembly && bytes > ASSEMBLY_BYTE_BUDGET ? [{ file, rule: "ASSET-27 assembly size", detail: `${bytes} > ${ASSEMBLY_BYTE_BUDGET} bytes` }] : [];
}

function checkGlb(file: string, glb: { bytes: number; document: Document }, input: ContractInput, entry: ProvenanceEntry | undefined): Violation[] {
  const { manifest } = input;
  const shell = manifest.shells.find((candidate) => fileOf(candidate.file) === file);
  const assembly = manifest.assemblies.find((candidate) => candidate.source.kind === "glb" && fileOf(candidate.source.file) === file);
  const nodes = shell ? checkShellNodes(file, glb.document, shell) : assembly ? checkAssemblyNodes(file, glb.document, assembly) : [];
  return [
    ...nodes,
    ...checkBudgets(file, glb.document, glb.bytes, shell, assembly),
    ...checkExtensions(file, glb.document),
    ...checkNames(file, glb.document, brandTerms(manifest)),
    ...checkImages(file, glb.document, entry),
  ];
}

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const blank = (value: unknown) => typeof value !== "string" || value.trim() === "";

function incompleteFields(entry: ProvenanceEntry): string[] {
  const origin = entry.origin as Partial<Record<string, string>> | undefined;
  const fields: [string, boolean][] = [
    ["origin.generator", origin?.kind === "generator" && blank(origin.generator)],
    ["origin.generatorVersion", origin?.kind === "generator" && blank(origin.generatorVersion)],
    ["origin.preset", origin?.kind === "generator" && blank(origin.preset)],
    ["origin.author", origin?.kind === "third-party" && blank(origin.author)],
    ["origin.url", origin?.kind === "third-party" && blank(origin.url)],
    ["origin.title", origin?.kind === "third-party" && blank(origin.title)],
    ["origin", origin?.kind !== "generator" && origin?.kind !== "third-party"],
    ["licence", blank(entry.licence)],
    ["tool.blender", blank(entry.tool?.blender)],
    ["tool.optimizer", blank(entry.tool?.optimizer)],
    ["producedOn", blank(entry.producedOn) || !isDate(entry.producedOn)],
  ];
  return fields.filter(([, bad]) => bad).map(([name]) => name);
}

function checkEntry(entry: ProvenanceEntry, presetIds: readonly string[]): Violation[] {
  const file = entry.file;
  const violations: Violation[] = [];
  const incomplete = incompleteFields(entry);
  if (incomplete.length > 0) violations.push({ file, rule: "ASSET-32 incomplete record", detail: `missing or invalid: ${incomplete.join(", ")}` });
  if (entry.noLogosBadgesOrBrandNames !== true) violations.push({ file, rule: "ASSET-31 no-logos declaration", detail: "noLogosBadgesOrBrandNames must be true" });
  if (!blank(entry.licence) && !LICENCES.includes(entry.licence)) violations.push({ file, rule: "ASSET-34 licence", detail: `licence "${entry.licence}" is not on the allow-list (${LICENCES.join(", ")})` });
  if (entry.paidService !== false) violations.push({ file, rule: "ASSET-34 paid service", detail: "paidService must be false" });
  if (entry.origin?.kind === "generator" && !blank(entry.origin.preset) && !presetIds.includes(entry.origin.preset)) {
    violations.push({ file, rule: "ASSET-35 preset", detail: `preset "${entry.origin.preset}" has no file in tools/blender/presets` });
  }
  return violations;
}

/** One record per file that exists, and a record for no other file. */
function checkRecords(input: ContractInput, exists: ReadonlySet<string>): Violation[] {
  const counts = new Map<string, number>();
  for (const entry of input.provenance) counts.set(entry.file, (counts.get(entry.file) ?? 0) + 1);
  const violations: Violation[] = [];
  for (const file of exists) {
    if (!counts.has(file)) violations.push({ file, rule: "ASSET-33 missing record", detail: "no provenance entry for this GLB" });
  }
  for (const [file, count] of counts) {
    if (!exists.has(file)) violations.push({ file, rule: "ASSET-33 orphan record", detail: "the provenance entry names a GLB that does not exist" });
    else if (count > 1) violations.push({ file, rule: "ASSET-33 duplicate record", detail: `${count} provenance entries name this GLB` });
  }
  return violations;
}

/** Files the viewer requests: every shell, and every GLB assembly as soon as a shell exists to place it on. */
function requiredFiles({ shells, assemblies }: VehicleAssetManifest): string[] {
  const assemblyFiles = shells.length > 0 ? assemblies.flatMap(({ source }) => (source.kind === "glb" ? [source.file] : [])) : [];
  return [...shells.map((shell) => shell.file), ...assemblyFiles];
}

/** Whether a .gitignore ignores the raw export folder, honoring the order of its rules and negations. */
function ignoresRawExports(gitignore: string): boolean {
  const segments = RAW_EXPORTS_PATH.split("/");
  const prefixes = segments.map((_, index) => segments.slice(0, index + 1).join("/"));
  let ignored = false;
  for (const line of gitignore.split(/\r?\n/)) {
    const rule = line.trim();
    if (rule === "" || rule.startsWith("#")) continue;
    const negated = rule.startsWith("!");
    const pattern = (negated ? rule.slice(1) : rule).replace(/\/$/, "");
    const anchored = pattern.includes("/");
    const source = pattern.replace(/^\//, "").replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\//g, "\u0000").replace(/\*\*/g, "\u0001").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]").replace(/\u0000/g, "(?:.*/)?").replace(/\u0001/g, ".*");
    const matcher = new RegExp(`^${source}$`);
    if (prefixes.some((prefix) => matcher.test(anchored ? prefix : (prefix.split("/").pop() as string)))) ignored = !negated;
  }
  return ignored;
}

/** Checks every rule of the contract and returns all the violations of one run. */
export function checkAssetContract(input: ContractInput): Violation[] {
  const exists = new Set([...input.glbs.keys(), ...input.unreadable.keys()]);
  const entries = new Map(input.provenance.map((entry) => [entry.file, entry]));
  const violations: Violation[] = [];
  for (const url of requiredFiles(input.manifest)) {
    if (!exists.has(fileOf(url))) violations.push({ file: url, rule: "ASSET-06 missing file", detail: "named by the manifest but not found in public/models" });
  }
  for (const [file, glb] of input.glbs) violations.push(...checkGlb(file, glb, input, entries.get(file)));
  for (const [file, reason] of input.unreadable) violations.push({ file, rule: "GLB unreadable", detail: reason });
  violations.push(...checkRecords(input, exists));
  for (const entry of input.provenance) violations.push(...checkEntry(entry, input.presetIds));
  if (!ignoresRawExports(input.gitignore)) violations.push({ file: ".gitignore", rule: "ASSET-37 raw exports", detail: `no rule ignores ${RAW_EXPORTS_PATH}/` });
  return violations;
}

/** The text report: the files that were checked, then every violation as "file | rule | detail". */
export function formatReport(checked: readonly string[], violations: readonly Violation[]): string {
  const files = checked.map((file) => `  checked ${file}`);
  const count = `${checked.length} ${checked.length === 1 ? "file" : "files"} checked`;
  if (violations.length === 0) return [...files, `${count}, no violations`].join("\n");
  const lines = violations.map((violation) => `  ${violation.file} | ${violation.rule} | ${violation.detail}`);
  return [...files, ...lines, `${violations.length} ${violations.length === 1 ? "violation" : "violations"} in ${count}`].join("\n");
}

/**
 * Reads the manifest, the committed GLBs, the provenance record, the preset ids and the repository
 * `.gitignore` for a `twines/` folder. A GLB that cannot be read is recorded with its reason instead of
 * stopping the run.
 */
export async function loadContractInput(twinesRoot: string, manifest: VehicleAssetManifest = MANIFEST): Promise<ContractInput> {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const modelsDir = join(twinesRoot, "public", "models");
  const files = existsSync(modelsDir) ? readdirSync(modelsDir).filter((name) => name.endsWith(".glb")).sort() : [];
  const glbs = new Map<string, { bytes: number; document: Document }>();
  const unreadable = new Map<string, string>();
  for (const file of files) {
    const path = join(modelsDir, file);
    try {
      glbs.set(file, { bytes: statSync(path).size, document: await io.readBinary(new Uint8Array(readFileSync(path))) });
    } catch (error) {
      unreadable.set(file, error instanceof Error ? error.message : String(error));
    }
  }
  const provenancePath = join(modelsDir, "provenance.json");
  const presetsDir = join(twinesRoot, "tools", "blender", "presets");
  const gitignorePath = join(twinesRoot, "..", ".gitignore");
  return {
    manifest,
    provenance: existsSync(provenancePath) ? (JSON.parse(readFileSync(provenancePath, "utf8")) as ProvenanceEntry[]) : [],
    presetIds: existsSync(presetsDir) ? readdirSync(presetsDir).filter((name) => name.endsWith(".json")).map((name) => name.replace(/\.json$/, "")).sort() : [],
    glbs,
    unreadable,
    gitignore: existsSync(gitignorePath) ? readFileSync(gitignorePath, "utf8") : "",
  };
}
