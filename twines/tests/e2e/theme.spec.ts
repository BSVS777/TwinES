import type { Page } from "@playwright/test";
import { SEED_EXPECTATIONS } from "../../prisma/seed-data";
import { MAINTENANCE_CATALOG } from "../../src/domain/part-health/catalog";
import { parseTokens, readGlobalsCss, resolveToken, type Theme } from "../support/css-tokens";
import { seedOwnerAccount } from "./support/accounts";
import { open, openOwnVehicle, signInApi } from "./support/app";
import { expect, test } from "./support/test";

const STATUS_LABEL = { green: "Green", yellow: "Yellow", orange: "Orange", red: "Red" } as const;
const TOKENS = parseTokens(readGlobalsCss());

/** What the page keeps on `window` for the checks that need a value from before or during a load. */
interface Probe {
  marker?: string;
  firstFrame?: string | null;
}

/** The CSS color the browser reports for a token's hex value, as `rgb(r, g, b)`. */
function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

const tokenRgb = (name: string, theme: Theme) => rgb(resolveToken(TOKENS, name, theme));

const root = (page: Page) => page.locator("html");
const radio = (page: Page, name: "System" | "Light" | "Dark") => page.getByRole("radio", { name, exact: true });
const bodyBackground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const storedChoice = (page: Page) => page.evaluate(() => window.localStorage.getItem("twines.theme"));
const probe = <K extends keyof Probe>(page: Page, key: K) => page.evaluate((name) => (window as unknown as Probe)[name], key);

/** Page errors and console errors, which include a React hydration mismatch in a production build. */
function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  return problems;
}

async function expectTheme(page: Page, theme: Theme, preference: "system" | Theme) {
  await expect(root(page)).toHaveAttribute("data-theme", theme);
  await expect(root(page)).toHaveAttribute("data-theme-preference", preference);
  expect(await root(page).evaluate((element) => element.style.colorScheme)).toBe(theme);
}

/** Records the theme on <html> at the first animation frame, which is before the first paint. */
async function captureFirstFrame(page: Page, storedChoiceBeforeLoad?: "light" | "dark") {
  await page.addInitScript((stored) => {
    if (stored) window.localStorage.setItem("twines.theme", stored);
    requestAnimationFrame(() => {
      (window as unknown as Probe).firstFrame = document.documentElement.getAttribute("data-theme");
    });
  }, storedChoiceBeforeLoad);
}

test.describe("theme, signed in", () => {
  test.beforeEach(async ({ page }) => {
    await signInApi(page.context().request, seedOwnerAccount());
  });

  test("THEME-05 THEME-10 the light theme renders with the light token values when the OS prefers light", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "/vehicles");

    await expectTheme(page, "light", "system");
    expect(await bodyBackground(page)).toBe(tokenRgb("--color-bg", "light"));
    await expect(radio(page, "System")).toBeChecked();
  });

  test("THEME-06 THEME-09 the dark theme renders with the dark token values when the OS prefers dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page, "/vehicles");

    await expectTheme(page, "dark", "system");
    expect(await bodyBackground(page)).toBe(tokenRgb("--color-bg", "dark"));
    expect(tokenRgb("--color-bg", "dark")).not.toBe(tokenRgb("--color-bg", "light"));
  });

  test("THEME-07 the 2D diagram follows the theme and keeps each zone's status color", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null;
        return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await page.emulateMedia({ colorScheme: "light" });
    await openOwnVehicle(page, "TWN-ORG");
    const diagram = page.getByRole("group", { name: "Vehicle diagram" });
    await expect(diagram).toBeVisible();
    const body = diagram.locator("path").first();
    const zone = diagram.getByRole("button", { name: "Coolant: Yellow" }).locator("rect");
    const fill = (target: typeof body) => target.evaluate((element) => getComputedStyle(element).fill);
    const yellow = rgb("#facc15");

    expect(await fill(body)).toBe(tokenRgb("--color-diagram-body", "light"));
    expect(await fill(zone)).toBe(yellow);

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(root(page)).toHaveAttribute("data-theme", "dark");

    expect(await fill(body)).toBe(tokenRgb("--color-diagram-body", "dark"));
    expect(tokenRgb("--color-diagram-body", "dark")).not.toBe(tokenRgb("--color-diagram-body", "light"));
    expect(await fill(zone)).toBe(yellow);
  });

  test("THEME-11 an OS change while following the system updates the theme without a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "/vehicles");
    await expectTheme(page, "light", "system");
    await page.evaluate(() => {
      (window as unknown as Probe).marker = "same document";
    });

    await page.emulateMedia({ colorScheme: "dark" });

    await expectTheme(page, "dark", "system");
    expect(await probe(page, "marker")).toBe("same document");
  });

  test("THEME-14 a manual choice overrides the OS, which no longer changes the theme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "/vehicles");

    await radio(page, "Dark").check();

    await expectTheme(page, "dark", "dark");
    expect(await bodyBackground(page)).toBe(tokenRgb("--color-bg", "dark"));
    expect(await storedChoice(page)).toBe("dark");

    await page.emulateMedia({ colorScheme: "dark" });
    await page.emulateMedia({ colorScheme: "light" });
    await expectTheme(page, "dark", "dark");
  });

  test("THEME-15 the choice persists across a reload and a new tab", async ({ page, context }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "/vehicles");
    await radio(page, "Dark").check();

    await page.reload();
    await page.waitForLoadState("networkidle");
    await expectTheme(page, "dark", "dark");
    await expect(radio(page, "Dark")).toBeChecked();

    const other = await context.newPage();
    await other.emulateMedia({ colorScheme: "light" });
    await open(other, "/vehicles");
    await expectTheme(other, "dark", "dark");
    await expect(radio(other, "Dark")).toBeChecked();
  });

  test("THEME-15 a choice made in one tab is applied to another tab that is already open", async ({ page, context }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "/vehicles");
    const other = await context.newPage();
    await other.emulateMedia({ colorScheme: "light" });
    await open(other, "/vehicles");

    await radio(other, "Dark").check();

    await expectTheme(page, "dark", "dark");
    await expect(radio(page, "Dark")).toBeChecked();
  });

  test("THEME-16 choosing system removes the stored override and follows the OS again", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "/vehicles");
    await radio(page, "Dark").check();
    await expectTheme(page, "dark", "dark");

    await radio(page, "System").check();

    await expectTheme(page, "light", "system");
    expect(await storedChoice(page)).toBeNull();

    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expectTheme(page, "dark", "system");
  });

  test("THEME-17 an invalid stored value is ignored without any error", async ({ page }) => {
    const problems = watchProblems(page);
    await page.addInitScript(() => window.localStorage.setItem("twines.theme", "purple"));
    await page.emulateMedia({ colorScheme: "dark" });

    await open(page, "/vehicles");

    await expectTheme(page, "dark", "system");
    await expect(radio(page, "System")).toBeChecked();
    expect(problems, "no page or console errors").toEqual([]);
  });

  test("THEME-18 a blocked storage still applies the choice for the page view, without errors", async ({ page }) => {
    const problems = watchProblems(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "/vehicles");
    await expectTheme(page, "light", "system");

    await radio(page, "Dark").check();

    await expectTheme(page, "dark", "dark");
    await expect(radio(page, "Dark")).toBeChecked();
    expect(problems, "no page or console errors").toEqual([]);
  });

  test("THEME-19 no application API request carries the theme choice", async ({ page, context }) => {
    const leaks: string[] = [];
    let apiRequests = 0;
    page.on("request", async (request) => {
      if (!new URL(request.url()).pathname.startsWith("/api/")) return;
      apiRequests += 1;
      const headers = await request.allHeaders();
      const carried = [request.url(), request.postData() ?? "", headers["cookie"] ?? ""].join("\n");
      if (/theme/i.test(carried)) leaks.push(`${request.method()} ${request.url()}`);
    });
    await page.emulateMedia({ colorScheme: "light" });
    await openOwnVehicle(page, "TWN-ORG");

    for (const choice of ["Dark", "Light", "System", "Dark"] as const) await radio(page, choice).check();
    await page.reload();
    await page.waitForLoadState("networkidle");
    // An API call made by the page itself, so the browser attaches its cookies like any client call.
    await page.evaluate(() => fetch("/api/vehicles"));

    await expectTheme(page, "dark", "dark");
    expect(apiRequests, "the listener saw API requests").toBeGreaterThan(0);
    expect(leaks, "API requests that carry the theme").toEqual([]);
    expect((await context.cookies()).filter((cookie) => /theme/i.test(cookie.name))).toEqual([]);
  });

  test("THEME-20 the toggle changes with the arrow keys and keeps focus on the control", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page, "/vehicles");
    await radio(page, "System").focus();

    await page.keyboard.press("ArrowRight");

    await expect(radio(page, "Light")).toBeChecked();
    await expect(radio(page, "Light")).toBeFocused();
    await expectTheme(page, "light", "light");

    await page.keyboard.press("ArrowRight");

    await expect(radio(page, "Dark")).toBeChecked();
    await expect(radio(page, "Dark")).toBeFocused();
    await expectTheme(page, "dark", "dark");
  });

  test("THEME-21 a stored dark over an OS light is already active at the first frame", async ({ page }) => {
    await captureFirstFrame(page, "dark");
    await page.emulateMedia({ colorScheme: "light" });

    await open(page, "/vehicles");

    expect(await probe(page, "firstFrame")).toBe("dark");
  });

  test("THEME-22 an OS dark without a stored choice is already active at the first frame", async ({ page }) => {
    await captureFirstFrame(page);
    await page.emulateMedia({ colorScheme: "dark" });

    await open(page, "/vehicles");

    expect(await probe(page, "firstFrame")).toBe("dark");
  });

  test("THEME-23 a stored choice that differs from the server HTML hydrates without errors or a change", async ({ page }) => {
    const problems = watchProblems(page);
    await page.addInitScript(() => window.localStorage.setItem("twines.theme", "dark"));
    await page.emulateMedia({ colorScheme: "light" });

    await open(page, "/vehicles");
    await expectTheme(page, "dark", "dark");
    await expect(radio(page, "Dark")).toBeChecked();
    await page.waitForTimeout(500);

    await expectTheme(page, "dark", "dark");
    expect(problems, "no hydration, page or console errors").toEqual([]);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`THEME-25 every part is stated as text in the ${theme} theme, across all four statuses`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      const seen = new Set<string>();

      for (const plate of ["TWN-ORG", "TWN-RED"]) {
        await openOwnVehicle(page, plate);
        await expectTheme(page, theme, "system");
        const items = page.getByRole("list", { name: "Vehicle parts" }).getByRole("listitem");
        await expect(items).toHaveCount(MAINTENANCE_CATALOG.length);

        for (const [index, part] of MAINTENANCE_CATALOG.entries()) {
          const status = SEED_EXPECTATIONS[plate].parts[part.id];
          seen.add(status);
          const item = items.nth(index);
          await expect(item.locator(`[data-status="${status}"]`)).toBeVisible();
          await expect(item, `${plate} ${part.name}`).toContainText(STATUS_LABEL[status]);
        }
      }

      expect([...seen].sort()).toEqual(["green", "orange", "red", "yellow"]);
    });
  }
});

test.describe("theme, signed out", () => {
  test("THEME-13 the sign-in page offers the theme control and applies a choice", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await open(page, "/sign-in");

    const group = page.getByRole("group", { name: "Theme" });
    await expect(group.getByRole("radio")).toHaveCount(3);
    await expect(radio(page, "System")).toBeChecked();

    await radio(page, "Dark").check();

    await expectTheme(page, "dark", "dark");
    expect(await bodyBackground(page)).toBe(tokenRgb("--color-bg", "dark"));
  });

  test("THEME-06 the sign-up page renders with the dark token values", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page, "/sign-up");

    await expectTheme(page, "dark", "system");
    expect(await bodyBackground(page)).toBe(tokenRgb("--color-bg", "dark"));
  });
});
