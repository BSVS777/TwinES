import type { Page, Request } from "@playwright/test";
import { seedOwnerAccount } from "./support/accounts";
import { ORIGIN, open, signInApi } from "./support/app";
import { expect, test } from "./support/test";

const FONT_FILE = /\.(?:woff2?|ttf|otf)(?:\?|$)/i;
const isFontRequest = (request: Request) => request.resourceType() === "font" || FONT_FILE.test(request.url());

/** Web font files the page has really loaded: next/font also registers a local fallback face, which is not one. */
const loadedWebFonts = (page: Page) =>
  page.evaluate(() => [...document.fonts].filter((face) => face.status === "loaded" && !/fallback/i.test(face.family)).length);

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
    await expect.poll(logoColor).not.toBe(light);

    expect(await logoColor()).toBe(await bodyColor());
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

  test("THEME-35 the served icon drops the needle and the hub at tab-icon sizes and keeps them at larger sizes", async ({ page }) => {
    const icon = await (await page.request.get("/icon.svg")).text();
    const withoutDetail = icon.replace(/<path class="detail"[^>]*\/>/g, "");
    expect(withoutDetail.length, "the served icon marks its needle and hub as detail").toBeLessThan(icon.length);
    const asImage = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

    // A browser tab loads the icon as an image, so the media query sees the rendered size, as it does here.
    async function render(svg: string, size: number) {
      await page.setContent(`<body style="margin:0"><img id="icon" src="${asImage(svg)}" width="${size}" height="${size}">`);
      await page.evaluate(() => (document.getElementById("icon") as HTMLImageElement).decode());
      return page.locator("#icon").screenshot();
    }

    for (const size of [16, 24]) {
      expect((await render(icon, size)).equals(await render(withoutDetail, size)), `${size} px icon has no needle`).toBe(true);
    }
    expect((await render(icon, 32)).equals(await render(withoutDetail, 32)), "32 px icon keeps the needle").toBe(false);
  });
});

test.describe("typography", () => {
  test("THEME-36 every font file comes from the application's own origin", async ({ page }) => {
    const requests = await collectRequests(page, () => open(page, "/sign-in"));

    const fonts = requests.filter(isFontRequest);
    expect(fonts.length, "the page requests at least one font file").toBeGreaterThan(0);
    for (const font of fonts) expect(new URL(font.url()).origin).toBe(ORIGIN);
    const foreign = requests.filter((request) => new URL(request.url()).origin !== ORIGIN);
    expect(foreign.map((request) => request.url())).toEqual([]);
    expect(await loadedWebFonts(page)).toBeGreaterThan(0);
  });

  test("THEME-37 text stays visible in a fallback font and the layout holds when the font file is blocked", async ({ page }) => {
    await page.route(FONT_FILE, (route) => route.abort());
    await open(page, "/sign-in");

    const heading = page.getByRole("heading", { name: "Sign in" });
    await expect(heading).toBeVisible();
    const style = await heading.evaluate((element) => {
      const computed = getComputedStyle(element);
      return { visibility: computed.visibility, opacity: computed.opacity, family: computed.fontFamily };
    });
    expect(style.visibility).toBe("visible");
    expect(style.opacity).toBe("1");
    expect(style.family).toMatch(/system-ui|sans-serif/i);
    expect(await loadedWebFonts(page)).toBe(0);

    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
