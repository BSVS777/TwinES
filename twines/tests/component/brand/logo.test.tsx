import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { THEMES, contrastRatio, parseTokens, readGlobalsCss, resolveToken } from "../../support/css-tokens";

afterEach(cleanup);

const TOKENS = parseTokens(readGlobalsCss());
const VARIANTS = [
  { name: "Logo", Component: Logo },
  { name: "LogoMark", Component: LogoMark },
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

describe("logo color", () => {
  it.each(THEMES)("THEME-33 the text color the logo inherits keeps at least 3:1 on the page background in the %s theme", (theme) => {
    const ratio = contrastRatio(resolveToken(TOKENS, "--color-text", theme), resolveToken(TOKENS, "--color-bg", theme));

    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
