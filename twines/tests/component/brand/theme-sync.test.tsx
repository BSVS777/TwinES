import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeSync } from "@/components/brand/ThemeSync";
import { THEME_CHANGE_EVENT } from "@/components/brand/theme/theme-store";
import { stubMatchMedia } from "../vehicle-health/match-media";

const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute("data-theme");
  root.removeAttribute("data-theme-preference");
  root.style.colorScheme = "";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const theme = () => root.getAttribute("data-theme");
const preference = () => root.getAttribute("data-theme-preference");

describe("ThemeSync", () => {
  it("renders nothing", () => {
    stubMatchMedia(false);

    const { container } = render(<ThemeSync />);

    expect(container).toBeEmptyDOMElement();
  });

  it("THEME-10 applies the OS light theme on mount when nothing is stored", () => {
    stubMatchMedia(false);

    render(<ThemeSync />);

    expect([theme(), preference(), root.style.colorScheme]).toEqual(["light", "system", "light"]);
  });

  it("THEME-09 applies the OS dark theme on mount when nothing is stored", () => {
    stubMatchMedia(true);

    render(<ThemeSync />);

    expect([theme(), preference(), root.style.colorScheme]).toEqual(["dark", "system", "dark"]);
  });

  it("THEME-11 follows an OS change while the preference is system", () => {
    const media = stubMatchMedia(false);
    render(<ThemeSync />);
    expect(theme()).toBe("light");

    act(() => media.change(true));
    expect(theme()).toBe("dark");

    act(() => media.change(false));
    expect(theme()).toBe("light");
  });

  it("THEME-14 ignores an OS change while a manual choice is stored", () => {
    localStorage.setItem("twines.theme", "dark");
    const media = stubMatchMedia(false);
    render(<ThemeSync />);
    expect([theme(), preference()]).toEqual(["dark", "dark"]);

    act(() => media.change(true));
    act(() => media.change(false));

    expect(theme()).toBe("dark");
  });

  it("THEME-15 follows a choice made in another tab", () => {
    stubMatchMedia(false);
    render(<ThemeSync />);

    act(() => {
      localStorage.setItem("twines.theme", "dark");
      window.dispatchEvent(new StorageEvent("storage", { key: "twines.theme", newValue: "dark" }));
    });
    expect([theme(), preference()]).toEqual(["dark", "dark"]);

    act(() => {
      localStorage.removeItem("twines.theme");
      window.dispatchEvent(new StorageEvent("storage", { key: "twines.theme", newValue: null }));
    });
    expect([theme(), preference()]).toEqual(["light", "system"]);
  });

  it("THEME-15 follows a storage clear, which carries no key", () => {
    localStorage.setItem("twines.theme", "dark");
    stubMatchMedia(false);
    render(<ThemeSync />);
    expect(theme()).toBe("dark");

    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });

    expect(theme()).toBe("light");
  });

  it("ignores a storage event about another key", () => {
    stubMatchMedia(false);
    render(<ThemeSync />);
    const apply = vi.spyOn(root, "setAttribute");

    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "something.else", newValue: "dark" }));
    });

    expect(apply).not.toHaveBeenCalled();
  });

  it("reacts to the same-tab event that the toggle dispatches", () => {
    stubMatchMedia(false);
    render(<ThemeSync />);

    act(() => {
      localStorage.setItem("twines.theme", "dark");
      window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    });

    expect(theme()).toBe("dark");
  });

  it("THEME-12 applies the light theme when the browser has no matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);

    render(<ThemeSync />);

    expect([theme(), preference()]).toEqual(["light", "system"]);
  });

  it("THEME-18 does not throw when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    stubMatchMedia(true);

    expect(() => render(<ThemeSync />)).not.toThrow();
    expect([theme(), preference()]).toEqual(["dark", "system"]);
  });

  it("stops listening when unmounted", () => {
    const media = stubMatchMedia(false);
    const { unmount } = render(<ThemeSync />);
    expect(media.listenerCount()).toBe(1);

    unmount();

    expect(media.listenerCount()).toBe(0);
    const apply = vi.spyOn(root, "setAttribute");
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    expect(apply).not.toHaveBeenCalled();
  });
});
