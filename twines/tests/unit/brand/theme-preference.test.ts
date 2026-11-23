import { describe, expect, it } from "vitest";
import { parseStoredPreference, resolveTheme, THEME_STORAGE_KEY } from "@/components/brand/theme/theme-preference";

describe("stored theme preference", () => {
  it("uses the key twines.theme", () => {
    expect(THEME_STORAGE_KEY).toBe("twines.theme");
  });

  it.each([
    ["THEME-17 an invalid string", "purple", "system"],
    ["THEME-17 an empty string", "", "system"],
    ["THEME-17 a wrongly cased value", "Dark", "system"],
    ["THEME-17 the word system itself (never stored)", "system", "system"],
    ["THEME-17 a missing value", null, "system"],
    ["THEME-17 an undefined value", undefined, "system"],
    ["THEME-17 a non-string value", 1, "system"],
    ["THEME-14 light is kept", "light", "light"],
    ["THEME-14 dark is kept", "dark", "dark"],
  ] as const)("%s", (_name, stored, expected) => {
    expect(parseStoredPreference(stored)).toBe(expected);
  });
});

describe("resolveTheme", () => {
  it.each([
    ["THEME-14 a stored dark wins over an OS light", "dark", false, "dark"],
    ["THEME-14 a stored light wins over an OS dark", "light", true, "light"],
    ["THEME-09 system with an OS dark is dark", "system", true, "dark"],
    ["THEME-10 system with an OS light is light", "system", false, "light"],
    ["THEME-12 system without an OS preference is light", "system", null, "light"],
    ["THEME-14 a stored dark without an OS preference is dark", "dark", null, "dark"],
  ] as const)("%s", (_name, preference, osDark, expected) => {
    expect(resolveTheme(preference, osDark)).toBe(expected);
  });
});
