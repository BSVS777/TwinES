import { fileURLToPath } from "node:url";
import { checkAssetContract, formatReport, loadContractInput } from "./contract";
import { MANIFEST } from "../../src/components/vehicle-health/assets/manifest";
import type { VehicleAssetManifest } from "../../src/components/vehicle-health/assets/types";

/**
 * `npm run assets:check`: reads the committed assets under a `twines/` folder, prints a report and returns
 * the exit code (0 when every rule holds, 1 otherwise).
 */
export async function run(twinesRoot: string, log: (line: string) => void = console.log, manifest: VehicleAssetManifest = MANIFEST): Promise<number> {
  const input = await loadContractInput(twinesRoot, manifest);
  const violations = checkAssetContract(input);
  log(formatReport([...input.glbs.keys(), ...input.unreadable.keys()].sort(), violations));
  return violations.length === 0 ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(await run(fileURLToPath(new URL("../../", import.meta.url))));
}
