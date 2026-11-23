import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { readPreference } from "@/components/brand/theme/theme-store";
import { stubMatchMedia } from "../vehicle-health/match-media";

const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute("data-theme");
  root.removeAttribute("data-theme-preference");
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const radio = (name: string) => screen.getByRole("radio", { name });

describe("ThemeToggle", () => {
  it("THEME-13 offers exactly system, light and dark in a labelled group", () => {
    render(<ThemeToggle />);

    const group = screen.getByRole("group", { name: "Theme" });
    expect(group.tagName).toBe("FIELDSET");
    expect(screen.getAllByRole("radio").map((input) => (input as HTMLInputElement).labels?.[0]?.textContent)).toEqual([
      "System",
      "Light",
      "Dark",
    ]);
    expect(screen.getAllByRole("radio")).toHaveLength(3);
  });

  it("THEME-13 marks the option in effect for assistive technology", () => {
    render(<ThemeToggle />);

    expect(radio("System")).toBeChecked();
    expect(radio("Light")).not.toBeChecked();
    expect(radio("Dark")).not.toBeChecked();
  });

  it("THEME-13 the legend is visually hidden but present", () => {
    render(<ThemeToggle />);

    const legend = screen.getByText("Theme", { selector: "legend" });
    expect(legend.className).toMatch(/visuallyHidden/);
  });

  it("THEME-14 choosing dark stores it, applies it at once and marks it", () => {
    render(<ThemeToggle />);

    fireEvent.click(radio("Dark"));

    expect(localStorage.getItem("twines.theme")).toBe("dark");
    expect([root.getAttribute("data-theme"), root.getAttribute("data-theme-preference"), root.style.colorScheme]).toEqual([
      "dark",
      "dark",
      "dark",
    ]);
    expect(radio("Dark")).toBeChecked();
    expect(radio("System")).not.toBeChecked();
  });

  it("THEME-14 choosing light over an OS dark applies light", () => {
    stubMatchMedia(true);
    render(<ThemeToggle />);

    fireEvent.click(radio("Light"));

    expect(localStorage.getItem("twines.theme")).toBe("light");
    expect(root.getAttribute("data-theme")).toBe("light");
  });

  it("THEME-16 choosing system removes the stored choice and follows the OS again", () => {
    render(<ThemeToggle />);
    fireEvent.click(radio("Dark"));

    fireEvent.click(radio("System"));

    expect(localStorage.getItem("twines.theme")).toBeNull();
    expect([root.getAttribute("data-theme"), root.getAttribute("data-theme-preference")]).toEqual(["light", "system"]);
    expect(radio("System")).toBeChecked();
  });

  it("THEME-15 shows the stored choice as the option in effect", () => {
    localStorage.setItem("twines.theme", "dark");

    render(<ThemeToggle />);

    expect(radio("Dark")).toBeChecked();
  });

  it("THEME-17 an invalid stored value shows system and no error", () => {
    localStorage.setItem("twines.theme", "purple");

    render(<ThemeToggle />);

    expect(radio("System")).toBeChecked();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("THEME-15 follows a choice made in another tab", () => {
    render(<ThemeToggle />);

    act(() => {
      localStorage.setItem("twines.theme", "light");
      window.dispatchEvent(new StorageEvent("storage", { key: "twines.theme", newValue: "light" }));
    });

    expect(radio("Light")).toBeChecked();
  });

  it("THEME-20 an arrow-key move selects the next option and keeps focus on the control", () => {
    render(<ThemeToggle />);
    radio("System").focus();

    // A browser answers an arrow key on a radio by moving focus to the next one and checking it,
    // which fires a click. jsdom has no such behavior, so that outcome is replayed here; the real
    // key press is covered by the e2e spec.
    const next = radio("Light");
    next.focus();
    fireEvent.click(next);

    expect(radio("Light")).toBeChecked();
    expect(document.activeElement).toBe(radio("Light"));
    expect(screen.getByRole("group", { name: "Theme" }).contains(document.activeElement)).toBe(true);
    expect(root.getAttribute("data-theme")).toBe("light");
  });

  it("THEME-18 survives a storage that throws on read and write: the choice still applies for this view", () => {
    readPreference(); // storage still works here: records "system" as the last known preference
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<ThemeToggle />);
    expect(radio("System")).toBeChecked();

    expect(() => fireEvent.click(radio("Dark"))).not.toThrow();
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(radio("Dark")).toBeChecked();

    expect(() => fireEvent.click(radio("System"))).not.toThrow();
    expect(root.getAttribute("data-theme")).toBe("light");
    expect(radio("System")).toBeChecked();
  });
});
