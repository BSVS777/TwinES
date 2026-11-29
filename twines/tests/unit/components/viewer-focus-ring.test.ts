import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const CSS = readFileSync("src/components/vehicle-health/Vehicle3D.module.css", "utf8");

/** The declarations of the first rule whose selector is exactly `selector`, or null. */
function declarationsOf(selector: string): string | null {
  const escaped = selector.replace(/[.[\]():]/g, "\\$&");
  return new RegExp(`(?:^|})\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(CSS)?.[1] ?? null;
}

describe("viewer focus rings (THEME-20, THEME-28)", () => {
  it.each([".hotspot", ".system", ".back"])("THEME-20 %s has a visible keyboard focus ring drawn with the focus token, which has its own contrast in each theme", (selector) => {
    const rule = declarationsOf(`${selector}:focus-visible`);

    expect(rule, `${selector}:focus-visible rule`).not.toBeNull();
    expect(rule).toMatch(/outline:\s*3px solid var\(--color-focus\)/);
    expect(rule).toMatch(/outline-offset:\s*2px/);
  });

  it("THEME-28 never removes the outline of a control", () => {
    expect(CSS).not.toMatch(/outline:\s*(none|0)\b/);
  });

  it("THEME-20 the focus ring uses a token and never a literal color", () => {
    for (const selector of [".hotspot", ".system", ".back"]) {
      expect(declarationsOf(`${selector}:focus-visible`)).not.toMatch(/#[0-9a-fA-F]{3,8}|rgb\(|hsl\(/);
    }
  });
});
