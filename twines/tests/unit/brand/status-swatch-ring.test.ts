import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { THEMES, contrastRatio, parseTokens, readGlobalsCss, resolveToken } from "../../support/css-tokens";

const VEHICLE_HEALTH = "src/components/vehicle-health";

/**
 * Every element filled with a status color, and where its ring is declared. `statusSelector` is the
 * rule that applies the status color with the `[data-status]` part removed; `ringSelector` is the
 * rule that must carry the ring (the same one, except where the fill sits on a nested selector).
 */
const SWATCHES = [
  { file: `${VEHICLE_HEALTH}/StatusBadge.module.css`, statusSelector: ".swatch", ringSelector: ".swatch" },
  { file: `${VEHICLE_HEALTH}/PartList.module.css`, statusSelector: ".overdue", ringSelector: ".overdue" },
  { file: `${VEHICLE_HEALTH}/HealthSummary.module.css`, statusSelector: ".overdue", ringSelector: ".overdue" },
  { file: `${VEHICLE_HEALTH}/PartDetailPanel.module.css`, statusSelector: ".overdue", ringSelector: ".overdue" },
  { file: `${VEHICLE_HEALTH}/VehicleDiagram2D.module.css`, statusSelector: ".zone .shape", ringSelector: ".shape" },
  { file: `${VEHICLE_HEALTH}/Vehicle3D.module.css`, statusSelector: ".hotspotFilled", ringSelector: ".hotspotFilled" },
] as const;

/** Status-colored graphics that sit on another drawn shape, not on the page surface, so no ring applies. */
const ON_VEHICLE = [{ file: `${VEHICLE_HEALTH}/VehicleDiagram2D.module.css`, statusSelector: ".zone .ring" }] as const;

const RING_PROPERTIES = ["border", "outline", "box-shadow", "stroke"];
const STATUS_FILL = /^(?:background|background-color|fill|stroke)$/;

interface Rule {
  selector: string;
  declarations: Map<string, string>;
}

function parseRules(css: string): Rule[] {
  const rules: Rule[] = [];
  for (const block of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const declarations = new Map<string, string>();
    for (const declaration of block[2].split(";")) {
      const [property, ...value] = declaration.split(":");
      if (value.length > 0) declarations.set(property.trim(), value.join(":").trim());
    }
    for (const selector of block[1].split(",")) {
      rules.push({ selector: selector.trim().replace(/\s+/g, " "), declarations });
    }
  }
  return rules;
}

function withoutStatusAttribute(selector: string): string {
  return selector.replace(/\[data-status="[a-z]+"\]/g, "");
}

function cssModules(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return cssModules(path);
    return entry.name.endsWith(".module.css") ? [relative(".", path).split(sep).join("/")] : [];
  });
}

function usesStatusColor(rule: Rule): boolean {
  return [...rule.declarations].some(
    ([property, value]) => STATUS_FILL.test(property) && /var\(--status-(?:green|yellow|orange|red)\)/.test(value),
  );
}

describe("status swatch ring (CSS)", () => {
  it("THEME-30 finds the rule parser's own cases", () => {
    const rules = parseRules('/* x */ .a, .b [data-status="red"] { border: 2px solid var(--r); fill: none; }');
    expect(rules.map((rule) => rule.selector)).toEqual([".a", '.b [data-status="red"]']);
    expect(rules[0].declarations.get("border")).toBe("2px solid var(--r)");
    expect(withoutStatusAttribute('.zone[data-status="red"] .shape')).toBe(".zone .shape");
  });

  it("THEME-30 covers every status-colored element in the style sheets, so a new swatch cannot skip the ring", () => {
    const found = cssModules("src").flatMap((file) =>
      parseRules(readFileSync(file, "utf8"))
        .filter(usesStatusColor)
        .map((rule) => `${file} ${withoutStatusAttribute(rule.selector)}`),
    );
    const known = [...SWATCHES, ...ON_VEHICLE].map((entry) => `${entry.file} ${entry.statusSelector}`);

    expect([...new Set(found)].sort()).toEqual([...new Set(known)].sort());
  });

  it.each(SWATCHES)("THEME-30 the $statusSelector swatch in $file is drawn with the status swatch ring", ({ file, ringSelector }) => {
    const rules = parseRules(readFileSync(file, "utf8")).filter((rule) => rule.selector === ringSelector);
    expect(rules.length, `rule ${ringSelector}`).toBeGreaterThan(0);

    const ring = rules.flatMap((rule) => [...rule.declarations]).find(
      ([property, value]) => RING_PROPERTIES.includes(property) && value.includes("var(--status-swatch-ring)"),
    );
    expect(ring, `${ringSelector} declares ${RING_PROPERTIES.join(", ")} with var(--status-swatch-ring)`).toBeDefined();
  });

  it.each(SWATCHES)("THEME-30 no status variant of $statusSelector in $file replaces the ring", ({ file, statusSelector }) => {
    const variants = parseRules(readFileSync(file, "utf8")).filter(
      (rule) => rule.selector.includes("[data-status=") && withoutStatusAttribute(rule.selector) === statusSelector,
    );
    for (const rule of variants) {
      for (const property of RING_PROPERTIES) {
        expect(rule.declarations.has(property), `${rule.selector} sets ${property}`).toBe(false);
      }
    }
  });

  it.each(THEMES)("THEME-30 the ring token is at least 3:1 against the %s surface the swatches sit on", (theme) => {
    const tokens = parseTokens(readGlobalsCss());
    const ring = resolveToken(tokens, "--status-swatch-ring", theme);
    for (const surface of ["--color-surface", "--color-bg", "--color-surface-subtle", "--color-accent-subtle"]) {
      expect(contrastRatio(ring, resolveToken(tokens, surface, theme)), `ring on ${surface}`).toBeGreaterThanOrEqual(3);
    }
  });
});
