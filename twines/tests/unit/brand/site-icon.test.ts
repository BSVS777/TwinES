import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ICON = readFileSync(join(process.cwd(), "src/app/icon.svg"), "utf8");

/** The `<path>` elements of the icon, with their attributes. */
const paths = () => [...ICON.matchAll(/<path\b([^>]*)\/?>/g)].map(([, attributes]) => attributes);

/** The `@media` blocks of the icon's embedded style, with their condition and body. */
const mediaBlocks = () => [...ICON.matchAll(/@media\s*([^{]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map(([, condition, body]) => ({ condition: condition.trim(), body }));

describe("site icon (src/app/icon.svg)", () => {
  it("THEME-35 draws the brackets, the arc, the needle and the hub as five shapes", () => {
    expect(paths()).toHaveLength(5);
  });

  it("THEME-35 marks the needle and the hub as detail and leaves the brackets and the arc unmarked", () => {
    const [firstBracket, secondBracket, arc, needle, hub] = paths();

    expect(needle).toMatch(/class="detail"/);
    expect(hub).toMatch(/class="detail"/);
    for (const shape of [firstBracket, secondBracket, arc]) expect(shape).not.toMatch(/class=/);
  });

  it("THEME-35 hides the detail when the icon is rendered at a small size, by a size media query", () => {
    const small = mediaBlocks().find(({ condition }) => /max-(?:width|height)\s*:\s*\d+px/.test(condition));

    expect(small, "a max-width or max-height media rule exists").toBeDefined();
    expect(small?.body).toMatch(/\.detail\s*\{[^}]*display\s*:\s*none/);
    const limit = Number(small?.condition.match(/(\d+)px/)?.[1]);
    expect(limit).toBeGreaterThanOrEqual(16);
    expect(limit).toBeLessThan(32);
  });

  it("THEME-35 keeps the dark color scheme rule", () => {
    expect(mediaBlocks().some(({ condition }) => /prefers-color-scheme\s*:\s*dark/.test(condition))).toBe(true);
  });
});
