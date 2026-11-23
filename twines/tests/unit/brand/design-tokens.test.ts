import { describe, expect, it } from "vitest";
import { STATUS_COLOR } from "@/components/vehicle-health/status-colors";
import {
  THEMES,
  contrastRatio,
  findCompliantRing,
  hueDegrees,
  hueDistance,
  isHex,
  parseTokens,
  readGlobalsCss,
  requireCompliantRing,
  resolveToken,
  type Theme,
} from "../../support/css-tokens";

const TOKENS = parseTokens(readGlobalsCss());
const NAMES = [...TOKENS.keys()];

const PRIMITIVE = /^--(ink|cobalt|rose|mint)-\d+$/;
const STATUS = /^--status-(green|yellow|orange|red)(-text)?$/;
const STATUS_COLORS = ["green", "yellow", "orange", "red"] as const;

/** Semantic tokens: everything that is neither a palette primitive nor a fixed status color. */
const SEMANTIC = NAMES.filter((name) => !PRIMITIVE.test(name) && !STATUS.test(name) && name !== "--font-sans");

/** The tokens the specification requires, whatever else the set holds. */
const REQUIRED = [
  "--color-bg",
  "--color-surface",
  "--color-text",
  "--color-text-muted",
  "--color-border",
  "--color-border-strong",
  "--color-accent",
  "--color-focus",
  "--status-swatch-ring",
];

function color(name: string, theme: Theme): string {
  return resolveToken(TOKENS, name, theme);
}

function ratio(foreground: string, background: string, theme: Theme): number {
  return contrastRatio(color(foreground, theme), color(background, theme));
}

describe("css token resolver", () => {
  const sheet = parseTokens(`
    /* --ignored: #000000; */
    :root {
      --base: #AABBCC;
      --alias: var(--base);
      --pair: light-dark(var(--alias), #112233);
      --nested: light-dark(light-dark(#010101, #020202), #030303);
      --empty: ;
      --loop-a: var(--loop-b);
      --loop-b: var(--loop-a);
      --dangling: var(--missing);
      --unsupported: rgb(0 0 0);
    }
  `);

  it("resolves a var() chain and normalizes hex to lower case", () => {
    expect(resolveToken(sheet, "--alias", "light")).toBe("#aabbcc");
  });

  it("picks the branch of light-dark() that matches the theme, including nested ones", () => {
    expect(resolveToken(sheet, "--pair", "light")).toBe("#aabbcc");
    expect(resolveToken(sheet, "--pair", "dark")).toBe("#112233");
    expect(resolveToken(sheet, "--nested", "light")).toBe("#010101");
    expect(resolveToken(sheet, "--nested", "dark")).toBe("#030303");
  });

  it("ignores declarations inside comments", () => {
    expect(sheet.has("--ignored")).toBe(false);
  });

  it.each([
    ["--empty", /is empty/],
    ["--loop-a", /circular/],
    ["--dangling", /not declared/],
    ["--unsupported", /unsupported value/],
    ["--nothing", /is not declared/],
  ])("fails loudly on %s", (name, message) => {
    expect(() => resolveToken(sheet, name, "light")).toThrow(message);
  });

  it("rejects a token declared twice", () => {
    expect(() => parseTokens(":root { --a: #000000; --a: #ffffff; }")).toThrow(/more than once/);
  });

  it("computes contrast and hue like the WCAG and HSL definitions", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
    expect(hueDegrees("#ff0000")).toBe(0);
    expect(hueDegrees("#00ff00")).toBe(120);
    expect(hueDegrees("#0000ff")).toBe(240);
    expect(hueDistance(350, 10)).toBe(20);
  });
});

describe("design token set", () => {
  it("THEME-02 holds every required token", () => {
    for (const name of REQUIRED) expect(TOKENS.has(name), `${name} is declared`).toBe(true);
  });

  it("THEME-02 declares each semantic token once, with a light and a dark value", () => {
    expect(SEMANTIC.length).toBeGreaterThan(0);
    for (const name of SEMANTIC) {
      expect(TOKENS.get(name), name).toMatch(/^light-dark\([\s\S]+,[\s\S]+\)$/);
    }
  });

  it.each(THEMES)("THEME-02 resolves every semantic token to a non-empty color in the %s theme", (theme) => {
    for (const name of SEMANTIC) expect(isHex(color(name, theme)), `${name} in ${theme}`).toBe(true);
  });

  it("THEME-02 light and dark define exactly the same semantic token names", () => {
    const resolved = (theme: Theme) => SEMANTIC.filter((name) => color(name, theme) !== "").sort();
    expect(resolved("light")).toEqual(resolved("dark"));
    expect(resolved("light")).toEqual([...SEMANTIC].sort());
  });

  it("THEME-02 palette primitives are plain hex values", () => {
    const primitives = NAMES.filter((name) => PRIMITIVE.test(name));
    expect(primitives.length).toBeGreaterThan(0);
    for (const name of primitives) expect(isHex(TOKENS.get(name) ?? ""), name).toBe(true);
  });
});

describe("status color tokens", () => {
  it("THEME-24 are plain hex declarations, never inside light-dark()", () => {
    for (const status of STATUS_COLORS) {
      for (const name of [`--status-${status}`, `--status-${status}-text`]) {
        expect(isHex(TOKENS.get(name) ?? ""), name).toBe(true);
      }
    }
  });

  it.each(STATUS_COLORS)("THEME-24 the %s status color is identical in both themes and equals the 3D mirror", (status) => {
    const light = color(`--status-${status}`, "light");
    expect(color(`--status-${status}`, "dark")).toBe(light);
    expect(color(`--status-${status}-text`, "dark")).toBe(color(`--status-${status}-text`, "light"));
    expect(STATUS_COLOR[status].toLowerCase()).toBe(light);
  });

  it("THEME-24 keeps the status values the product owner approved", () => {
    expect(STATUS_COLORS.map((status) => color(`--status-${status}`, "light"))).toEqual([
      "#2e7d32",
      "#facc15",
      "#f97316",
      "#b91c1c",
    ]);
  });
});

describe("accent hue", () => {
  const ACCENT_HUE_TARGET = 100;

  it.each(THEMES)("THEME-04 the %s accent differs from every status hue by at least 30 degrees", (theme) => {
    const accent = hueDegrees(color("--color-accent", theme));
    for (const status of STATUS_COLORS) {
      const distance = hueDistance(accent, hueDegrees(color(`--status-${status}`, theme)));
      expect(distance, `accent against ${status}`).toBeGreaterThanOrEqual(30);
    }
  });

  it.each(THEMES)("THEME-04 the %s accent keeps the design target of %s degrees from the status hues", (theme) => {
    const accent = hueDegrees(color("--color-accent", theme));
    for (const status of STATUS_COLORS) {
      const distance = hueDistance(accent, hueDegrees(color(`--status-${status}`, theme)));
      expect(distance, `accent against ${status}`).toBeGreaterThanOrEqual(ACCENT_HUE_TARGET);
    }
  });
});

/** [foreground, background] pairs set as normal-size text. */
const TEXT_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["--color-text", "--color-bg"],
  ["--color-text", "--color-surface"],
  ["--color-text", "--color-surface-subtle"],
  ["--color-text", "--color-accent-subtle"],
  ["--color-text", "--color-diagram-body"],
  ["--color-text-muted", "--color-bg"],
  ["--color-text-muted", "--color-surface"],
  ["--color-text-muted", "--color-surface-subtle"],
  ["--color-accent", "--color-bg"],
  ["--color-accent", "--color-surface"],
  ["--color-accent", "--color-accent-subtle"],
  ["--color-on-accent", "--color-accent"],
  ["--color-on-accent", "--color-accent-hover"],
  ["--color-danger", "--color-bg"],
  ["--color-danger", "--color-surface"],
  ["--color-on-danger", "--color-danger"],
  ["--color-danger-subtle-text", "--color-danger-subtle"],
  ["--color-success-subtle-text", "--color-success-subtle"],
  ["--color-success-subtle-text", "--color-surface"],
];

/** Pairs that are also set as large text (headings and large links). */
const LARGE_TEXT_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["--color-text", "--color-bg"],
  ["--color-text", "--color-surface"],
  ["--color-accent", "--color-bg"],
  ["--color-accent", "--color-surface"],
];

describe("text contrast", () => {
  describe.each([
    ["THEME-26", "light"],
    ["THEME-27", "dark"],
  ] as const)("%s %s theme", (id, theme) => {
    it.each(TEXT_PAIRS)(`${id} %s on %s is at least 4.5:1`, (foreground, background) => {
      expect(ratio(foreground, background, theme)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(LARGE_TEXT_PAIRS)(`${id} large text %s on %s is at least 3:1`, (foreground, background) => {
      expect(ratio(foreground, background, theme)).toBeGreaterThanOrEqual(3);
    });
  });
});

describe("UI component contrast", () => {
  it.each(THEMES)("THEME-28 the input border and button boundary are at least 3:1 on their surface in %s", (theme) => {
    for (const surface of ["--color-surface", "--color-bg"]) {
      expect(ratio("--color-border-strong", surface, theme), `border-strong on ${surface}`).toBeGreaterThanOrEqual(3);
    }
    expect(ratio("--color-accent", "--color-surface", theme), "filled button boundary").toBeGreaterThanOrEqual(3);
    expect(ratio("--color-danger", "--color-surface", theme), "danger button boundary").toBeGreaterThanOrEqual(3);
    expect(ratio("--color-success", "--color-surface", theme), "success message boundary").toBeGreaterThanOrEqual(3);
  });

  it.each(THEMES)("THEME-28 the 2D diagram outline is at least 3:1 against its fills and the surface in %s", (theme) => {
    for (const fill of ["--color-diagram-body", "--color-diagram-wheel", "--color-surface"]) {
      expect(ratio("--color-diagram-stroke", fill, theme), `diagram stroke on ${fill}`).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(THEMES)("THEME-28 the focus indicator is at least 3:1 on the page and surface colors in %s", (theme) => {
    for (const surface of ["--color-bg", "--color-surface", "--color-accent-subtle"]) {
      expect(ratio("--color-focus", surface, theme), `focus on ${surface}`).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("status text contrast", () => {
  it.each(THEMES)("THEME-29 text on each status color is at least 4.5:1 in %s", (theme) => {
    for (const status of STATUS_COLORS) {
      expect(ratio(`--status-${status}-text`, `--status-${status}`, theme), status).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("status swatch ring", () => {
  it("THEME-30 premise: the Red swatch is below 3:1 against the dark surface, so a ring is required", () => {
    expect(ratio("--status-red", "--color-surface", "dark")).toBeLessThan(3);
  });

  it("THEME-30 the ring token is at least 3:1 against the dark surface", () => {
    expect(ratio("--status-swatch-ring", "--color-surface", "dark")).toBeGreaterThanOrEqual(3);
  });

  it("THEME-30 the ring token is also at least 3:1 against the light surface, because the ring is used in both themes", () => {
    expect(ratio("--status-swatch-ring", "--color-surface", "light")).toBeGreaterThanOrEqual(3);
  });

  it.each(THEMES)("THEME-30 a compliant ring exists for the %s surface", (theme) => {
    const surface = color("--color-surface", theme);
    expect(findCompliantRing(surface, [color("--status-swatch-ring", theme)])).not.toBeNull();
  });
});

describe("ring that cannot reach the threshold", () => {
  const SURFACE = "#808080";
  const CANDIDATES = ["#7a7a7a", "#8c8c8c", "#999999"];

  it("THEME-31 finds no ring on a surface where no candidate reaches 3:1", () => {
    for (const candidate of CANDIDATES) expect(contrastRatio(candidate, SURFACE)).toBeLessThan(3);
    expect(findCompliantRing(SURFACE, CANDIDATES)).toBeNull();
  });

  it("THEME-31 reports that situation as a failure that leaves the status colors to the product owner", () => {
    expect(() => requireCompliantRing(SURFACE, CANDIDATES)).toThrow(/Status colors must stay unchanged.*product owner/);
  });

  it("THEME-31 returns the first compliant candidate when one exists", () => {
    expect(requireCompliantRing(SURFACE, [...CANDIDATES, "#ffffff"])).toBe("#ffffff");
  });

  it("THEME-31 never lets a failing ring change the status colors", () => {
    for (const status of STATUS_COLORS) {
      expect(color(`--status-${status}`, "dark")).toBe(STATUS_COLOR[status].toLowerCase());
    }
  });
});
