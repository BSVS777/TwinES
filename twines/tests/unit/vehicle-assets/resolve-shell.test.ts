import { describe, expect, it } from "vitest";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { normalizeName, resolveShell } from "@/components/vehicle-health/assets/resolve-shell";
import type { VehicleAssetManifest } from "@/components/vehicle-health/assets/types";
import { SEED_VEHICLES } from "../../../prisma/seed-data";
import { RESOLVER_MANIFEST, RESOLVER_SHELLS, shell } from "../../support/asset-fixtures";

const resolvedId = (make: string, model: string, bodyType: "sedan" | "hatchback" | "suv" | "pickup", manifest = RESOLVER_MANIFEST) =>
  resolveShell(manifest, { make, model, bodyType })?.id ?? null;

const seeded = (plate: string) => {
  const spec = SEED_VEHICLES.find((vehicle) => vehicle.plate === plate);
  if (!spec) throw new Error(`seed vehicle ${plate} not found`);
  return spec;
};

describe("normalizeName", () => {
  it.each([
    ["  Toyota  ", "toyota"],
    ["COROLLA", "corolla"],
    ["Land   Rover", "land rover"],
    [" Alfa \t Romeo \n", "alfa romeo"],
    ["", ""],
  ])("ASSET-09 turns %j into %j", (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });
});

describe("resolveShell", () => {
  it("ASSET-08 selects the specific shell for an exact match", () => {
    expect(resolvedId("Toyota", "Corolla", "sedan")).toBe("sedan-corolla");
  });

  it("ASSET-09 ignores case, outer whitespace and repeated inner whitespace", () => {
    expect(resolvedId(" toyota ", "COROLLA  ", "sedan")).toBe("sedan-corolla");
    expect(resolvedId("HONDA", "  fit", "hatchback")).toBe("hatchback-fit");
  });

  it.each(["TWN-GRN", "TWN-YLW", "TWN-ORG", "TWN-RED"])("ASSET-10 gives the seeded vehicle %s its own specific shell", (plate) => {
    const { make, model, bodyType } = seeded(plate);

    const resolved = resolveShell(RESOLVER_MANIFEST, { make, model, bodyType });

    expect(resolved?.match.kind).toBe("specific");
    expect(resolved?.id).toBe(`${bodyType}-${model.toLowerCase()}`);
  });

  it("ASSET-11 gives Sentra the generic sedan shell and Rio the generic hatchback shell", () => {
    const sentra = seeded("TWN-OVR");
    const rio = seeded("TWN-OTH");

    expect(resolvedId(sentra.make, sentra.model, sentra.bodyType)).toBe("sedan-generic");
    expect(resolvedId(rio.make, rio.model, rio.bodyType)).toBe("hatchback-generic");
  });

  it("ASSET-11 resolves the seeded Nissan Sentra to the generic sedan shell in the production manifest, and the Corolla stays specific", () => {
    const sentra = seeded("TWN-OVR");
    const corolla = seeded("TWN-GRN");

    expect(resolvedId(sentra.make, sentra.model, sentra.bodyType, MANIFEST)).toBe("sedan-generic");
    expect(resolveShell(MANIFEST, sentra)?.file).toBe("/models/sedan-generic.glb");
    expect(resolvedId(corolla.make, corolla.model, corolla.bodyType, MANIFEST)).toBe("sedan-corolla");
  });

  it("ASSET-12 uses the generic shell for the same make with another model", () => {
    expect(resolvedId("Toyota", "Camry", "sedan")).toBe("sedan-generic");
  });

  it("ASSET-12 does not use a specific shell for a vehicle that matches only the model", () => {
    expect(resolvedId("Chevrolet", "Corolla", "sedan")).toBe("sedan-generic");
  });

  it("ASSET-13 uses the generic shell of the vehicle's body type when only make and model match", () => {
    expect(resolvedId("Honda", "Fit", "suv")).toBe("suv-generic");
  });

  it.each([
    ["sedan", "sedan-generic"],
    ["hatchback", "hatchback-generic"],
    ["suv", "suv-generic"],
    ["pickup", "pickup-generic"],
  ] as const)("ASSET-14 falls back to the generic %s shell for an unknown vehicle", (bodyType, expected) => {
    expect(resolvedId("Unlisted", "Model X", bodyType)).toBe(expected);
  });

  it("ASSET-18 returns null for an emptied manifest", () => {
    const empty: VehicleAssetManifest = { ...RESOLVER_MANIFEST, shells: [] };

    expect(resolveShell(empty, { make: "Toyota", model: "Corolla", bodyType: "sedan" })).toBeNull();
  });

  it("ASSET-18 returns null when the manifest has no shell for the body type (primitive fallback)", () => {
    const sedansOnly: VehicleAssetManifest = { ...RESOLVER_MANIFEST, shells: RESOLVER_SHELLS.filter((entry) => entry.id.startsWith("sedan")) };

    expect(resolveShell(sedansOnly, { make: "Toyota", model: "Hilux", bodyType: "pickup" })).toBeNull();
  });

  it("ASSET-18 still resolves a specific shell when no generic shell of its body type exists", () => {
    const manifest: VehicleAssetManifest = { ...RESOLVER_MANIFEST, shells: [RESOLVER_SHELLS[0]] };

    expect(resolveShell(manifest, { make: "Toyota", model: "Corolla", bodyType: "sedan" })?.id).toBe("sedan-corolla");
    expect(resolveShell(manifest, { make: "Toyota", model: "Camry", bodyType: "sedan" })).toBeNull();
  });

  it("ASSET-08 compares the manifest's own text with the same normalization", () => {
    const messy = shell("sedan-corolla", { kind: "specific", make: " TOYOTA ", model: "Corolla ", bodyType: "sedan" });
    const manifest: VehicleAssetManifest = { shells: [messy], assemblies: [], systems: [] };

    expect(resolveShell(manifest, { make: "toyota", model: "corolla", bodyType: "sedan" })?.id).toBe("sedan-corolla");
  });
});
