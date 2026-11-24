import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { THEMES, contrastRatio, parseTokens, readGlobalsCss, resolveToken } from "../../support/css-tokens";

afterEach(cleanup);

const TOKENS = parseTokens(readGlobalsCss());
const VARIANTS = [
  { name: "Logo", Component: Logo },
  { name: "LogoMark", Component: LogoMark },
  { name: "LogoMark simplified", Component: (props: ComponentProps<typeof LogoMark>) => <LogoMark simplified {...props} /> },
] as const;

/** A hex color, a color function or a CSS named color: anything that would not follow the theme. */
const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(|\b(?:black|white|red|green|blue|gray|grey|yellow|orange)\b/i;

describe.each(VARIANTS)("$name", ({ Component }) => {
  it("THEME-34 is announced as TwinES when given a title", () => {
    render(<Component title="TwinES" />);

    const image = screen.getByRole("img", { name: "TwinES" });
    expect(image.tagName.toLowerCase()).toBe("svg");
    expect(image).not.toHaveAttribute("aria-hidden");
  });

  it("THEME-34 is hidden from assistive technology without a title", () => {
    const { container } = render(<Component />);

    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).not.toHaveAttribute("role");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("THEME-33 draws every shape with currentColor and holds no color literal", () => {
    const { container } = render(<Component title="TwinES" />);

    const shapes = [...container.querySelectorAll("path, circle, rect")];
    expect(shapes.length).toBeGreaterThan(0);
    for (const shape of shapes) expect(shape.getAttribute("fill")).toBe("currentColor");
    expect(container.innerHTML.replace(/currentColor/g, "")).not.toMatch(COLOR_LITERAL);
    expect(container.querySelector("style, image, text, foreignObject")).toBeNull();
  });
});

describe("Logo", () => {
  it("THEME-33 adds the wordmark, drawn as paths, to the mark", () => {
    const { container: mark } = render(<LogoMark />);
    const markShapes = mark.querySelectorAll("path, circle").length;
    cleanup();
    const { container: full } = render(<Logo />);

    expect(full.querySelectorAll("path, circle").length).toBeGreaterThan(markShapes);
    expect(full.querySelector("text")).toBeNull();
  });

  it("passes a class name through to the svg", () => {
    const { container } = render(<Logo className="brandLogo" />);

    expect(container.querySelector("svg")).toHaveClass("brandLogo");
  });
});

/** Every vertex a path draws, read from its absolute M, L, H, V and A commands (an arc contributes its end point). */
function pathPoints(d: string): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  for (const [, command, args] of d.matchAll(/([MLHVAZ])([^MLHVAZ]*)/g)) {
    const values = args.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
    if (command === "H") x = values[0];
    else if (command === "V") y = values[0];
    else if (command === "A") [x, y] = values.slice(-2);
    else if (command !== "Z") [x, y] = values;
    if (command !== "Z") points.push({ x, y });
  }
  return points;
}

/** The six wordmark glyph paths of the full logo, in reading order: T, w, i, n, E, S. */
function wordmarkGlyphs(): string[] {
  const { container } = render(<Logo />);
  return [...container.querySelectorAll("g path")].map((path) => path.getAttribute("d") ?? "");
}

const extent = (d: string, axis: "x" | "y") => {
  const values = pathPoints(d).map((point) => point[axis]);
  return { min: Math.min(...values), max: Math.max(...values) };
};

describe("Logo wordmark spacing", () => {
  it("THEME-33 keeps the w clear of the T stem, so the pair no longer reads as Tvvin", () => {
    const [t, w] = wordmarkGlyphs();
    const stemRight = Math.max(...pathPoints(t).filter((point) => point.y === 20).map((point) => point.x));

    expect(extent(w, "x").min - stemRight).toBeGreaterThanOrEqual(4.5);
  });

  it("THEME-33 moves every letter after the T together, so the other gaps keep their size", () => {
    const [, w, i, n, e] = wordmarkGlyphs();

    expect(extent(i, "x").min - extent(w, "x").max).toBeCloseTo(2.6, 2);
    expect(extent(n, "x").min - extent(i, "x").max).toBeCloseTo(2.6, 2);
    expect(extent(e, "x").min - extent(n, "x").max).toBeCloseTo(3.4, 2);
  });

  it("THEME-33 keeps the whole wordmark inside the logo's view box", () => {
    const { container } = render(<Logo />);
    const width = Number(container.querySelector("svg")?.getAttribute("viewBox")?.split(" ")[2]);
    const group = container.querySelector("g")?.getAttribute("transform") ?? "";
    const offset = Number(group.match(/translate\(([-\d.]+)/)?.[1]);
    const right = Math.max(...wordmarkGlyphs().map((d) => extent(d, "x").max));

    expect(offset + right).toBeLessThanOrEqual(width);
  });
});

describe("LogoMark simplified", () => {
  const shapes = (element: ReactElement) => {
    const { container } = render(element);
    const paths = [...container.querySelectorAll("path")].map((path) => path.getAttribute("d"));
    cleanup();
    return paths;
  };

  it("THEME-33 keeps only the mirrored brackets and the arc, with no needle and no hub", () => {
    const full = shapes(<LogoMark />);
    const simplified = shapes(<LogoMark simplified />);

    expect(full).toHaveLength(5);
    expect(simplified).toHaveLength(3);
    expect(simplified).toEqual(full.slice(0, 3));
  });

  it("THEME-33 also simplifies the mark inside the full logo and leaves the wordmark alone", () => {
    const full = shapes(<Logo />);
    const simplified = shapes(<Logo simplified />);

    expect(simplified).toHaveLength(full.length - 2);
    expect(simplified.slice(3)).toEqual(full.slice(5));
  });
});

describe("logo color", () => {
  it.each(THEMES)("THEME-33 the text color the logo inherits keeps at least 3:1 on the page background in the %s theme", (theme) => {
    const ratio = contrastRatio(resolveToken(TOKENS, "--color-text", theme), resolveToken(TOKENS, "--color-bg", theme));

    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
