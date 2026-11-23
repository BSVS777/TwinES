import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useResolvedTheme } from "@/components/brand/theme/useResolvedTheme";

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
