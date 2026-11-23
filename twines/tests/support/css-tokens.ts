import { readFileSync } from "node:fs";

/**
 * A small CSS design-token reader for tests. It parses the custom properties declared in
 * `globals.css`, follows `var()` chains, picks the matching branch of `light-dark()` for a chosen
 * theme and returns a hex color. It understands exactly the value forms the token file uses and
 * throws on anything else, so an unsupported declaration is a loud failure rather than a silent pass.
 */

export type Theme = "light" | "dark";

export const THEMES: readonly Theme[] = ["light", "dark"];
export const GLOBALS_CSS_PATH = "src/app/globals.css";

const HEX = /^#[0-9a-f]{6}$/i;
const DECLARATION = /(--[a-z0-9-]+)\s*:\s*([^;]*);/g;

export type TokenTable = ReadonlyMap<string, string>;

export function readGlobalsCss(): string {
  return readFileSync(GLOBALS_CSS_PATH, "utf8");
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Every custom property declared in the sheet, with its raw value. A name declared twice is an error. */
export function parseTokens(css: string): TokenTable {
  const tokens = new Map<string, string>();
  for (const match of stripComments(css).matchAll(DECLARATION)) {
    const [, name, value] = match;
    if (tokens.has(name)) throw new Error(`${name} is declared more than once`);
    tokens.set(name, value.trim());
  }
  return tokens;
}

function splitTopLevel(args: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of args) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current.trim());
  return parts;
}

function resolveValue(tokens: TokenTable, value: string, theme: Theme, trail: readonly string[]): string {
  const text = value.trim();
  if (text === "") throw new Error(`${trail.join(" -> ")} is empty`);
  if (HEX.test(text)) return text.toLowerCase();

  const lightDark = /^light-dark\(([\s\S]*)\)$/.exec(text);
  if (lightDark) {
    const branches = splitTopLevel(lightDark[1]);
    if (branches.length !== 2 || branches.some((branch) => branch === "")) {
      throw new Error(`${trail.join(" -> ")}: light-dark() needs exactly two non-empty arguments`);
    }
    return resolveValue(tokens, theme === "light" ? branches[0] : branches[1], theme, trail);
  }

  const reference = /^var\(\s*(--[a-z0-9-]+)\s*\)$/i.exec(text);
  if (reference) {
    const name = reference[1];
    if (trail.includes(name)) throw new Error(`circular reference: ${[...trail, name].join(" -> ")}`);
    const next = tokens.get(name);
    if (next === undefined) throw new Error(`${trail.join(" -> ")} refers to ${name}, which is not declared`);
    return resolveValue(tokens, next, theme, [...trail, name]);
  }

  throw new Error(`${trail.join(" -> ")}: unsupported value "${text}"`);
}

/** The hex color a token has in the given theme. */
export function resolveToken(tokens: TokenTable, name: string, theme: Theme): string {
  const raw = tokens.get(name);
  if (raw === undefined) throw new Error(`${name} is not declared`);
  return resolveValue(tokens, raw, theme, [name]);
}

export function isHex(value: string): boolean {
  return HEX.test(value);
}

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [number, number, number];
}

/** WCAG 2.1 relative luminance. */
export function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG 2.1 contrast ratio, always at least 1. */
export function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

/** HSL hue in degrees, 0 to 360. */
export function hueDegrees(hex: string): number {
  const [red, green, blue] = channels(hex).map((channel) => channel / 255);
  const max = Math.max(red, green, blue);
  const delta = max - Math.min(red, green, blue);
  if (delta === 0) return 0;
  let hue: number;
  if (max === red) hue = ((green - blue) / delta) % 6;
  else if (max === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  return (hue * 60 + 360) % 360;
}

/** Shortest angular distance between two hues, 0 to 180. */
export function hueDistance(a: number, b: number): number {
  const difference = Math.abs(a - b) % 360;
  return difference > 180 ? 360 - difference : difference;
}

export const RING_MIN_CONTRAST = 3;

/** The first candidate that reaches the ring contrast against the surface, or null when none does. */
export function findCompliantRing(surface: string, candidates: readonly string[], minimum = RING_MIN_CONTRAST): string | null {
  return candidates.find((candidate) => contrastRatio(candidate, surface) >= minimum) ?? null;
}

/**
 * Fails when no ring reaches the threshold. The message states the rule: the status colors are
 * never edited to make the ring work; the conflict goes back to the product owner (THEME-31).
 */
export function requireCompliantRing(surface: string, candidates: readonly string[]): string {
  const ring = findCompliantRing(surface, candidates);
  if (ring === null) {
    throw new Error(
      `No ring candidate reaches ${RING_MIN_CONTRAST}:1 against ${surface}. ` +
        "Status colors must stay unchanged; return this conflict to the product owner for a decision.",
    );
  }
  return ring;
}

/** Tokens whose name starts with this prefix are mirrored in TypeScript for the 3D scene. */
export const MIRRORED_PREFIX = "--scene-";

/**
 * Compares a TypeScript mirror with the CSS tokens for both themes (THEME-03). `sources` names the
 * CSS token each key mirrors; `values` holds the mirrored hex per theme. Returns every problem found.
 */
export function mirrorProblems(
  tokens: TokenTable,
  sources: Readonly<Record<string, string>>,
  values: Readonly<Record<Theme, Readonly<Record<string, string>>>>,
): string[] {
  const problems: string[] = [];
  const keys = Object.keys(sources);

  for (const key of keys) {
    const cssName = sources[key];
    if (!tokens.has(cssName)) {
      problems.push(`mirror entry "${key}" names ${cssName}, which is not declared in CSS`);
      continue;
    }
    for (const theme of THEMES) {
      const mirrored = values[theme][key];
      if (mirrored === undefined) {
        problems.push(`mirror entry "${key}" has no ${theme} value`);
        continue;
      }
      const resolved = resolveToken(tokens, cssName, theme);
      if (mirrored.toLowerCase() !== resolved) {
        problems.push(`${cssName} is ${resolved} in ${theme} but the mirror has ${mirrored}`);
      }
    }
  }

  for (const theme of THEMES) {
    for (const key of Object.keys(values[theme])) {
      if (!keys.includes(key)) problems.push(`${theme} mirror value "${key}" has no source token`);
    }
  }

  const named = new Set(Object.values(sources));
  for (const name of tokens.keys()) {
    if (name.startsWith(MIRRORED_PREFIX) && !named.has(name)) {
      problems.push(`${name} is marked as mirrored but no mirror entry names it`);
    }
  }

  return problems;
}
