import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SCENE_LOOK, SCENE_TOKENS } from "@/components/brand/theme/scene-tokens";
import { SceneLighting } from "@/components/vehicle-health/three/SceneLighting";

// drei and the lights are replaced by attribute doubles; jsdom has no GPU. Every prop that decides
// whether the scene is lit locally and without a network is recorded on a data attribute.
vi.mock("@react-three/drei", () => ({
  Environment: (props: { children?: ReactNode; preset?: string; files?: string; path?: string; resolution?: number; environmentIntensity?: number }) => (
    <div
      data-testid="environment"
      data-preset={props.preset ?? "none"}
      data-files={props.files ?? "none"}
      data-path={props.path ?? "none"}
      data-resolution={props.resolution}
      data-intensity={props.environmentIntensity}
    >
      {props.children}
    </div>
  ),
  Lightformer: (props: { form?: string; intensity?: number }) => <div data-testid="lightformer" data-form={props.form} data-intensity={props.intensity} />,
  ContactShadows: (props: { frames?: number; color?: string }) => <div data-testid="contact-shadows" data-frames={props.frames} data-color={props.color} />,
}));

// The lights and the ground are R3F tags, which jsdom renders as unknown elements and React warns about.
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SceneLighting", () => {
  it("ASSET-38 builds the environment from lightformers, never from a preset, a file or a remote path", () => {
    render(<SceneLighting theme="light" ready />);

    const environment = screen.getByTestId("environment");
    expect(environment).toHaveAttribute("data-preset", "none");
    expect(environment).toHaveAttribute("data-files", "none");
    expect(environment).toHaveAttribute("data-path", "none");
    expect(screen.getAllByTestId("lightformer").length).toBeGreaterThanOrEqual(3);
    expect(Number(environment.getAttribute("data-resolution"))).toBeLessThanOrEqual(256);
  });

  it.each(["light", "dark"] as const)("THEME-31 lights the %s scene with that theme's environment intensity", (theme) => {
    render(<SceneLighting theme={theme} ready />);

    expect(Number(screen.getByTestId("environment").getAttribute("data-intensity"))).toBe(SCENE_LOOK[theme].environmentIntensity);
  });

  it("THEME-31 relights the scene when the theme changes, without rebuilding the contact shadow", () => {
    const { rerender } = render(<SceneLighting theme="light" ready />);
    const shadow = screen.getByTestId("contact-shadows");

    rerender(<SceneLighting theme="dark" ready />);

    expect(Number(screen.getByTestId("environment").getAttribute("data-intensity"))).toBe(SCENE_LOOK.dark.environmentIntensity);
    expect(screen.getByTestId("contact-shadows")).toBe(shadow);
  });

  it("THEME-31 gives the key light the theme's intensity", () => {
    const { container, rerender } = render(<SceneLighting theme="light" ready />);
    const key = () => Number(container.querySelector("directionallight")?.getAttribute("intensity"));
    expect(key()).toBe(SCENE_LOOK.light.keyLightIntensity);

    rerender(<SceneLighting theme="dark" ready />);

    expect(key()).toBe(SCENE_LOOK.dark.keyLightIntensity);
  });

  it("renders the contact shadow once and takes its color from the theme tokens", () => {
    const { rerender } = render(<SceneLighting theme="light" ready />);
    expect(screen.getByTestId("contact-shadows")).toHaveAttribute("data-frames", "1");
    expect(screen.getByTestId("contact-shadows")).toHaveAttribute("data-color", SCENE_TOKENS.light.shadow);

    rerender(<SceneLighting theme="dark" ready />);

    expect(screen.getByTestId("contact-shadows")).toHaveAttribute("data-color", SCENE_TOKENS.dark.shadow);
  });

  it("renders the contact shadow again when the model becomes ready, because one frame is not enough before that", () => {
    const { rerender } = render(<SceneLighting theme="light" ready={false} />);
    const before = screen.getByTestId("contact-shadows");

    rerender(<SceneLighting theme="light" ready />);

    // A new key remounts the element, so the single frame is drawn with the model in the scene.
    expect(screen.getByTestId("contact-shadows")).not.toBe(before);
  });

  it("keeps the same contact shadow while the readiness does not change", () => {
    const { rerender } = render(<SceneLighting theme="light" ready />);
    const before = screen.getByTestId("contact-shadows");

    rerender(<SceneLighting theme="dark" ready />);

    expect(screen.getByTestId("contact-shadows")).toBe(before);
  });
});
