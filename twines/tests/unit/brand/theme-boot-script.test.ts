import { describe, expect, it } from "vitest";
import { THEME_BOOT_SCRIPT } from "@/components/brand/theme/theme-boot-script";

interface Fakes {
  stored?: string | null;
  /** `true` or `false` for the OS preference; `"absent"` removes matchMedia altogether. */
  osDark?: boolean | "absent";
  storageThrows?: boolean;
}

/** Runs the shipped script string against fake browser objects and returns what it wrote to <html>. */
function run({ stored = null, osDark = false, storageThrows = false }: Fakes) {
  const attributes: Record<string, string> = {};
  const root = {
    style: { colorScheme: "" },
    setAttribute: (name: string, value: string) => {
      attributes[name] = value;
    },
  };
  const localStorage = {
    getItem: (key: string) => {
      if (storageThrows) throw new Error("storage blocked");
      return key === "twines.theme" ? stored : null;
    },
  };
  const matchMedia = osDark === "absent" ? undefined : () => ({ matches: osDark });
  new Function("document", "localStorage", "matchMedia", THEME_BOOT_SCRIPT)({ documentElement: root }, localStorage, matchMedia);
  return { theme: attributes["data-theme"], preference: attributes["data-theme-preference"], colorScheme: root.style.colorScheme };
}

describe("THEME_BOOT_SCRIPT", () => {
  it("THEME-21 a stored dark wins over an OS light", () => {
    expect(run({ stored: "dark", osDark: false })).toEqual({ theme: "dark", preference: "dark", colorScheme: "dark" });
  });

  it("THEME-21 a stored light wins over an OS dark", () => {
    expect(run({ stored: "light", osDark: true })).toEqual({ theme: "light", preference: "light", colorScheme: "light" });
  });

  it("THEME-22 an OS dark without a stored choice is dark", () => {
    expect(run({ stored: null, osDark: true })).toEqual({ theme: "dark", preference: "system", colorScheme: "dark" });
  });

  it("THEME-10 an OS light without a stored choice is light", () => {
    expect(run({ stored: null, osDark: false })).toEqual({ theme: "light", preference: "system", colorScheme: "light" });
  });

  it("THEME-17 an invalid stored value is ignored and the system applies", () => {
    expect(run({ stored: "purple", osDark: true })).toEqual({ theme: "dark", preference: "system", colorScheme: "dark" });
  });

  it("THEME-18 a throwing storage falls back to the system without throwing", () => {
    expect(run({ storageThrows: true, osDark: true })).toEqual({ theme: "dark", preference: "system", colorScheme: "dark" });
  });

  it("THEME-12 without matchMedia the light theme applies", () => {
    expect(run({ stored: null, osDark: "absent" })).toEqual({ theme: "light", preference: "system", colorScheme: "light" });
  });

  it("THEME-12 a stored dark still applies without matchMedia", () => {
    expect(run({ stored: "dark", osDark: "absent" })).toEqual({ theme: "dark", preference: "dark", colorScheme: "dark" });
  });

  it("is a static ES5 string with no interpolation or modern syntax", () => {
    expect(THEME_BOOT_SCRIPT).not.toMatch(/=>|\bconst\b|\blet\b|`|\$\{|\bimport\b/);
  });
});
