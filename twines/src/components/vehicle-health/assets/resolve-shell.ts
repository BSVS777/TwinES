import type { BodyType } from "@/application/ports";
import type { ShellAsset, VehicleAssetManifest } from "./types";

/** Trims, collapses inner whitespace and lower-cases, because make and model are free text. */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

/**
 * Picks the model to show: the specific shell whose make, model and body type all match, otherwise the
 * generic shell of the body type, otherwise `null` (the caller draws the primitive model).
 */
export function resolveShell(
  manifest: VehicleAssetManifest,
  vehicle: { make: string; model: string; bodyType: BodyType },
): ShellAsset | null {
  const make = normalizeName(vehicle.make);
  const model = normalizeName(vehicle.model);
  const specific = manifest.shells.find(
    ({ match }) =>
      match.kind === "specific" &&
      match.bodyType === vehicle.bodyType &&
      normalizeName(match.make) === make &&
      normalizeName(match.model) === model,
  );
  if (specific) return specific;
  return manifest.shells.find(({ match }) => match.kind === "generic" && match.bodyType === vehicle.bodyType) ?? null;
}
