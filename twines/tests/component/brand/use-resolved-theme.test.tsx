import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useResolvedTheme } from "@/components/brand/theme/useResolvedTheme";
import { Vehicle3D } from "@/components/vehicle-health/Vehicle3D";
import { MANIFEST } from "@/components/vehicle-health/assets/manifest";
import { PART_ROWS } from "../vehicle-health/fixtures";
import { stubMatchMedia } from "../vehicle-health/match-media";

// jsdom has no WebGL: the canvas and the scene are replaced by elements that expose what Vehicle3D
// hands the scene, which is the only thing the wiring test needs.
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children: React.ReactNode }) => <div data-testid="canvas">{children}</div>,
}));

vi.mock("@react-three/drei", () => ({
  Html: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/vehicle-health/three/CameraRig", () => ({ CameraRig: () => null }));

vi.mock("@/components/vehicle-health/VehicleScene", () => ({
  VehicleScene: ({ theme }: { theme?: string }) => <div data-testid="vehicle-scene" data-theme-prop={theme ?? "none"} />,
}));

/** No shell exists, so the primitive scene (the one that carries the theme) is what renders, whichever shells the production manifest gains. */
const NO_SHELLS = { ...MANIFEST, shells: [] };

const root = document.documentElement;

beforeEach(() => root.removeAttribute("data-theme"));

afterEach(cleanup);

/** MutationObserver callbacks run as microtasks, so the change is awaited inside act. */
async function setTheme(value: string | null) {
  await act(async () => {
    if (value === null) root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", value);
  });
}

describe("useResolvedTheme", () => {
  it("THEME-08 is light when the root has no theme yet", () => {
    expect(renderHook(() => useResolvedTheme()).result.current).toBe("light");
  });

  it("THEME-08 reads the theme the boot script set", () => {
    root.setAttribute("data-theme", "dark");

    expect(renderHook(() => useResolvedTheme()).result.current).toBe("dark");
  });

  it("THEME-08 follows data-theme through a MutationObserver", async () => {
    const { result } = renderHook(() => useResolvedTheme());
    expect(result.current).toBe("light");

    await setTheme("dark");
    expect(result.current).toBe("dark");

    await setTheme("light");
    expect(result.current).toBe("light");
  });

  it("treats an unknown attribute value as light", async () => {
    const { result } = renderHook(() => useResolvedTheme());

    await setTheme("purple");

    expect(result.current).toBe("light");
  });

  it("stops observing when unmounted", async () => {
    const { result, unmount } = renderHook(() => useResolvedTheme());
    unmount();

    await setTheme("dark");

    expect(result.current).toBe("light");
  });
});

describe("Vehicle3D theme wiring", () => {
  it("THEME-08 gives the scene the resolved theme and follows it", async () => {
    stubMatchMedia(false);
    root.setAttribute("data-theme", "light");
    render(<Vehicle3D bodyType="sedan" make="Unknown" model="Unknown" parts={PART_ROWS} selectedPartId={null} onSelect={() => undefined} manifest={NO_SHELLS} />);
    expect(screen.getByTestId("vehicle-scene")).toHaveAttribute("data-theme-prop", "light");

    await setTheme("dark");

    expect(screen.getByTestId("vehicle-scene")).toHaveAttribute("data-theme-prop", "dark");
    vi.unstubAllGlobals();
  });
});
