import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { HealthStatus } from "@/domain/part-health/health-estimator";
import { STATUS_COLOR, hotspotAppearance } from "@/components/vehicle-health/status-colors";
import { SCENE_TOKENS, SCENE_TOKEN_SOURCES } from "@/components/brand/theme/scene-tokens";
import { MIRRORED_PREFIX, THEMES, mirrorProblems, parseTokens, resolveToken } from "../../support/css-tokens";

const CSS = readFileSync("src/app/globals.css", "utf8");
const STATUSES: readonly HealthStatus[] = ["green", "yellow", "orange", "red"];

function cssColor(status: HealthStatus): string {
  const match = new RegExp(`--status-${status}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(CSS);
  if (!match) throw new Error(`--status-${status} is not defined in globals.css`);
  return match[1].toLowerCase();
}

describe("3D status colors", () => {
  it.each(STATUSES)("VIEW-02 the %s hotspot color matches its --status CSS variable", (status) => {
    expect(STATUS_COLOR[status].toLowerCase()).toBe(cssColor(status));
  });

  it("defines exactly the four statuses", () => {
    expect(Object.keys(STATUS_COLOR).sort()).toEqual([...STATUSES].sort());
  });
});

describe("hotspotAppearance", () => {
  it("VIEW-05 uses the status color and a glow for the selected part only", () => {
    const idle = hotspotAppearance("red", false);
    const selected = hotspotAppearance("red", true);

    expect(idle.color).toBe(STATUS_COLOR.red);
    expect(selected.color).toBe(STATUS_COLOR.red);
    expect(selected.scale).toBeGreaterThan(idle.scale);
    expect(selected.emissiveIntensity).toBeGreaterThan(idle.emissiveIntensity);
  });

  it("keeps each status color when highlighted", () => {
    for (const status of STATUSES) expect(hotspotAppearance(status, true).color).toBe(STATUS_COLOR[status]);
  });
});

describe("3D scene token mirror", () => {
  const TOKENS = parseTokens(CSS);

  it.each(THEMES)("THEME-03 every SCENE_TOKENS entry equals the CSS token it names in the %s theme", (theme) => {
    for (const [key, cssName] of Object.entries(SCENE_TOKEN_SOURCES)) {
      const mirrored = SCENE_TOKENS[theme][key as keyof typeof SCENE_TOKEN_SOURCES];
      expect(mirrored.toLowerCase(), `${key} (${cssName})`).toBe(resolveToken(TOKENS, cssName, theme));
    }
  });

  it("THEME-03 finds no problem between the real mirror and the real CSS", () => {
    expect(mirrorProblems(TOKENS, SCENE_TOKEN_SOURCES, SCENE_TOKENS)).toEqual([]);
  });

  it("THEME-03 every mirrored CSS token has a mirror entry", () => {
    const mirrored = [...TOKENS.keys()].filter((name) => name.startsWith(MIRRORED_PREFIX));
    expect(mirrored.sort()).toEqual(Object.values(SCENE_TOKEN_SOURCES).sort());
  });

  describe("detects drift (fixtures)", () => {
    const sheet = parseTokens(":root { --scene-ground: light-dark(#111111, #222222); --scene-extra: #333333; }");
    const values = { light: { ground: "#111111" }, dark: { ground: "#222222" } };

    it("THEME-03 accepts a mirror that equals the CSS", () => {
      expect(mirrorProblems(parseTokens(":root { --scene-ground: light-dark(#111111, #222222); }"), { ground: "--scene-ground" }, values)).toEqual(
        [],
      );
    });

    it("THEME-03 fails a mirror entry whose CSS token does not exist", () => {
      const ground = parseTokens(":root { --scene-ground: light-dark(#111111, #222222); }");
      const problems = mirrorProblems(ground, { ground: "--scene-ground", missing: "--scene-missing" }, {
        light: { ...values.light, missing: "#000000" },
        dark: { ...values.dark, missing: "#000000" },
      });
      expect(problems).toEqual([expect.stringMatching(/--scene-missing, which is not declared/)]);
    });

    it("THEME-03 fails a CSS token marked as mirrored without a mirror entry", () => {
      const problems = mirrorProblems(sheet, { ground: "--scene-ground" }, values);
      expect(problems).toEqual([expect.stringMatching(/--scene-extra is marked as mirrored but no mirror entry/)]);
    });

    it("THEME-03 fails a value that differs from the CSS in one theme", () => {
      const problems = mirrorProblems(sheet, { ground: "--scene-ground" }, { light: { ground: "#111111" }, dark: { ground: "#999999" } });
      expect(problems.some((problem) => /#222222 in dark but the mirror has #999999/.test(problem))).toBe(true);
    });
  });
});
