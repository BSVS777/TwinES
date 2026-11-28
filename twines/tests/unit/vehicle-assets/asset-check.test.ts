import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { run } from "../../../scripts/assets/check";
import { FIXTURE_MANIFEST } from "../../support/glb-fixtures";
import { loadFixtureRepository, type FixtureRepository } from "../../support/contract-repository";

let repository: FixtureRepository | undefined;
afterEach(() => {
  repository?.cleanup();
  repository = undefined;
});

function capture() {
  const lines: string[] = [];
  return { lines, log: (line: string) => lines.push(line) };
}

describe("assets:check", () => {
  it("ASSET-39 prints the files it checked and exits 0 on a conforming repository", async () => {
    repository = await loadFixtureRepository();
    const { lines, log } = capture();

    const code = await run(repository.twinesRoot, log, FIXTURE_MANIFEST);

    expect(code).toBe(0);
    const output = lines.join("\n");
    for (const file of ["engine-bay.glb", "sedan-corolla.glb", "wheel-brake.glb"]) expect(output).toContain(file);
    expect(output).toContain("3 files checked, no violations");
  });

  it("ASSET-40 prints every violation with its file and rule and exits 1", async () => {
    repository = await loadFixtureRepository();
    writeFileSync(join(repository.modelsDir, "broken.glb"), "not a glb");
    writeFileSync(join(repository.twinesRoot, "..", ".gitignore"), "node_modules/\n");
    const { lines, log } = capture();

    const code = await run(repository.twinesRoot, log, FIXTURE_MANIFEST);

    expect(code).toBe(1);
    const output = lines.join("\n");
    expect(output).toContain("broken.glb | GLB unreadable |");
    expect(output).toContain(".gitignore | ASSET-37 raw exports |");
    expect(output).toContain("broken.glb | ASSET-33 missing record |");
  });

  it("checks the production manifest by default", async () => {
    repository = await loadFixtureRepository(MANIFEST);
    const { log } = capture();

    // The repository holds one fixture GLB per shell and assembly of the production manifest, so every rule runs against it.
    expect(await run(repository.twinesRoot, log)).toBe(0);
  });
});
