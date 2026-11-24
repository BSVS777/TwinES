import type { Page, Request } from "@playwright/test";
import { seedOwnerAccount } from "./support/accounts";
import { open, signInApi } from "./support/app";
import { expect, test } from "./support/test";

/** Records every request the page makes while `action` runs and the network settles. */
async function collectRequests(page: Page, action: () => Promise<void>): Promise<Request[]> {
  const requests: Request[] = [];
  page.on("request", (request) => requests.push(request));
  await action();
  return requests;
}

test.describe("logo", () => {
  test("THEME-32 the logo is in the shell header when signed in", async ({ page }) => {
    await signInApi(page.context().request, seedOwnerAccount());
    await open(page, "/vehicles");

    const header = page.getByRole("banner");
    await expect(header.locator("svg").first()).toBeVisible();
    await expect(header.getByRole("link", { name: "TwinES" })).toBeVisible();
  });

  for (const path of ["/sign-in", "/sign-up"]) {
    test(`THEME-32 THEME-34 the logo is on ${path} and announced as TwinES`, async ({ page }) => {
      await open(page, path);

      await expect(page.getByRole("img", { name: "TwinES" })).toBeVisible();
    });
  }

  test("THEME-33 the logo takes the text color of the active theme", async ({ page }) => {
    const logo = page.getByRole("img", { name: "TwinES" });
    const logoColor = () => logo.evaluate((svg) => getComputedStyle(svg).color);
    const bodyColor = () => page.evaluate(() => getComputedStyle(document.body).color);
    await open(page, "/sign-in");

    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const light = await logoColor();
    expect(light).toBe(await bodyColor());

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const dark = await logoColor();

    expect(dark).toBe(await bodyColor());
    expect(dark).not.toBe(light);
  });
});

test.describe("site icon", () => {
  test("THEME-35 the SVG icon is served, declared in the head, and no favicon.ico is requested", async ({ page }) => {
    const requests = await collectRequests(page, () => open(page, "/sign-in"));

    const icons = await page.locator('link[rel~="icon"]').evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
    expect(icons.length).toBeGreaterThan(0);
    for (const href of icons) expect(new URL(href).pathname).toBe("/icon.svg");

    const response = await page.request.get(icons[0]);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
    expect(await response.text()).toContain("<svg");

    expect(requests.map((request) => new URL(request.url()).pathname)).not.toContain("/favicon.ico");
  });
});
