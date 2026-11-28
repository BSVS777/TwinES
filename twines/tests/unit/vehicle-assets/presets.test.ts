import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const PRESETS_DIR = fileURLToPath(new URL("../../../tools/blender/presets/", import.meta.url));
const BODY_TYPES = ["sedan", "hatchback", "suv", "pickup"];
const SOURCE_KINDS = ["parametric", "kenney"];
/** Every shell of the production manifest has one preset: id, body type and the cargo feature its profile needs. */
const SHELL_PRESETS: Readonly<Record<string, { bodyType: string; cargo: string }>> = {
  "sedan-corolla": { bodyType: "sedan", cargo: "trunk" },
  "sedan-generic": { bodyType: "sedan", cargo: "trunk" },
  "hatchback-fit": { bodyType: "hatchback", cargo: "hatch" },
  "hatchback-generic": { bodyType: "hatchback", cargo: "hatch" },
  "suv-tucson": { bodyType: "suv", cargo: "hatch" },
  "suv-generic": { bodyType: "suv", cargo: "hatch" },
  "pickup-hilux": { bodyType: "pickup", cargo: "bed" },
  "pickup-generic": { bodyType: "pickup", cargo: "bed" },
};
const CARGO_FEATURES = ["trunk", "hatch", "bed"];
// The open bed of a pickup: floor height, side wall and tailgate thickness, in meters (read by shell.py).
const BED_KEYS = ["floorHeight", "wallThickness", "tailgateThickness"];
const EXPECTED_PLACEMENTS: Readonly<Record<string, number>> = { "engine-bay": 1, "wheel-brake": 4 };
// Per-assembly dimension parameters read by tools/blender/twines_gen/assemblies.py (ASSET-19, ASSET-20).
const EXPECTED_ASSEMBLY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  "engine-bay": ["length", "width", "height"],
  "wheel-brake": ["rimRadius", "rimWidth", "discRadius", "discThickness", "padThickness"],
};

type Json = Record<string, unknown>;

function presetFiles(): string[] {
  return existsSync(PRESETS_DIR)
    ? readdirSync(PRESETS_DIR).filter((name) => name.endsWith(".json"))
    : [];
}

function readPreset(file: string): Json {
  return JSON.parse(readFileSync(`${PRESETS_DIR}${file}`, "utf8")) as Json;
}

function numbersOf(value: unknown): number[] {
  return Object.values(value as Json) as number[];
}

const files = presetFiles();

describe("vehicle shell presets", () => {
  it("ASSET-35 ships at least the first shell preset (sedan-corolla)", () => {
    expect(files).toContain("sedan-corolla.json");
  });

  it("ASSET-01 ASSET-35 ships exactly the eight shell presets: one specific and one generic per body type", () => {
    expect([...files].sort()).toEqual(Object.keys(SHELL_PRESETS).map((id) => `${id}.json`).sort());
  });

  describe.each(files)("%s", (file) => {
    const preset = readPreset(file);

    it("ASSET-35 parses and its id equals the file name", () => {
      expect(preset.id).toBe(file.replace(/\.json$/, ""));
    });

    it("ASSET-35 declares a known body type and a known source kind", () => {
      expect(BODY_TYPES).toContain(preset.bodyType);
      expect(SOURCE_KINDS).toContain((preset.source as Json).kind);
    });

    it("ASSET-35 declares the cargo feature its body type needs (trunk, hatch or bed)", () => {
      const id = preset.id as string;
      expect(CARGO_FEATURES).toContain(preset.cargo);
      expect(preset.cargo, `cargo of ${id}`).toBe(SHELL_PRESETS[id]?.cargo);
      expect(preset.bodyType, `bodyType of ${id}`).toBe(SHELL_PRESETS[id]?.bodyType);
    });

    it("ASSET-35 gives a pickup bed positive finite bed parameters and any other cargo none", () => {
      if (preset.cargo !== "bed") {
        expect(preset.bed).toBeUndefined();
        return;
      }
      for (const key of BED_KEYS) {
        const value = (preset.bed as Json | undefined)?.[key];
        expect(Number.isFinite(value), `bed.${key}`).toBe(true);
        expect(value as number).toBeGreaterThan(0);
      }
    });

    it("ASSET-35 has finite dimensions and profile numbers", () => {
      for (const section of ["dimensions", "profile"]) {
        const values = numbersOf(preset[section]);
        expect(values.length).toBeGreaterThan(0);
        for (const value of values) {
          expect(Number.isFinite(value)).toBe(true);
        }
      }
    });

    it("ASSET-35 declares placements as {position, rotation, scale} 3-vectors", () => {
      const placements = preset.placements as Record<string, Json[]>;
      for (const [assembly, count] of Object.entries(EXPECTED_PLACEMENTS)) {
        expect(placements[assembly]).toHaveLength(count);
        for (const transform of placements[assembly]) {
          for (const key of ["position", "rotation", "scale"]) {
            const vector = transform[key] as number[];
            expect(vector).toHaveLength(3);
            expect(vector.every((component) => Number.isFinite(component))).toBe(true);
          }
        }
      }
    });

    it("ASSET-19 ASSET-20 declares positive finite dimension parameters for each assembly", () => {
      const assemblies = preset.assemblies as Record<string, Json> | undefined;
      expect(assemblies).toBeDefined();
      for (const [assembly, keys] of Object.entries(EXPECTED_ASSEMBLY_PARAMS)) {
        const params = assemblies?.[assembly];
        expect(params, `assemblies.${assembly}`).toBeDefined();
        for (const key of keys) {
          const value = params?.[key];
          expect(Number.isFinite(value), `assemblies.${assembly}.${key}`).toBe(true);
          expect(value as number).toBeGreaterThan(0);
        }
      }
    });
  });
});
