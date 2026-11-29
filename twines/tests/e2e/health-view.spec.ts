import type { Page } from "@playwright/test";
import { SEED_EXPECTATIONS } from "../../prisma/seed-data";
import { MAINTENANCE_CATALOG } from "../../src/domain/part-health/catalog";
import { seedOwnerAccount } from "./support/accounts";
import { ORIGIN, openOwnVehicle, ownVehicleId, send, signInApi } from "./support/app";
import { expect, test } from "./support/test";
import { MODEL_TIMEOUT, expectStillOverTime, position } from "./support/viewer";

const STATUS_LABEL = { green: "Green", yellow: "Yellow", orange: "Orange", red: "Red" } as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

test.beforeEach(async ({ page }) => {
  await signInApi(page.context().request, seedOwnerAccount());
});

const partsList = (page: Page) => page.getByRole("list", { name: "Vehicle parts" });
const detailPanel = (page: Page) => page.getByRole("region", { name: "Part details" });
const model3D = (page: Page) => page.getByRole("group", { name: "Vehicle 3D model" });

/** The part's hotspot on the 3D model (its accessible name carries the status). */
const hotspot = (page: Page, name: string, status: keyof typeof STATUS_LABEL) =>
  model3D(page).getByRole("button", { name: `${name}: ${STATUS_LABEL[status]}` });

/** A system hotspot on a shell model: named with its label and, when a part needs attention, the status. */
const systemHotspot = (page: Page, label: string) => model3D(page).getByRole("button", { name: new RegExp(`^${label}`) });

/**
 * The element whose screen position shows the model turning. A shell has only system hotspots in the
 * overview, so it is the wheels system; the primitive model keeps a hotspot on every part, so it is Tires.
 */
const rotationProbe = (page: Page, plate: string, source: "glb" | "primitive") =>
  source === "glb" ? systemHotspot(page, "Wheels and brakes") : seededHotspot(page, plate, "tires");

/**
 * Makes every model file fail to load, so the page falls back to the primitive model (ASSET-15). Every seeded vehicle
 * has a shell now, so the cases that characterize the primitive model (a hotspot on every part) reach it this way.
 */
async function primitiveModel(page: Page) {
  await page.route("**/models/*.glb", (route) => route.abort());
}

/** A part's hotspot on the model of a seeded vehicle, named with the status the seed gives that part. */
const seededHotspot = (page: Page, plate: string, partId: (typeof MAINTENANCE_CATALOG)[number]["id"]) => {
  const name = MAINTENANCE_CATALOG.find((part) => part.id === partId)?.name ?? partId;
  return hotspot(page, name, SEED_EXPECTATIONS[plate].parts[partId]);
};

/** Console errors and page errors, leaving out Chromium's own line for a request the test aborted on purpose. */
function collectProblems(page: Page, { allowedAbort }: { allowedAbort?: RegExp } = {}): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const induced = allowedAbort && /^Failed to load resource/.test(message.text()) && allowedAbort.test(message.location().url);
    if (!induced) problems.push(`console: ${message.text()}`);
  });
  return problems;
}

/** Disables WebGL for the page, as VIEW-06 does. */
async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (/webgl/i.test(type)) return null;
      return (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
}

test.describe("vehicle health view", () => {
  test("VIEW-01 the summary shows the vehicle, its overall status, the next maintenance and the generic-intervals notice", async ({ page }) => {
    const id = await openOwnVehicle(page, "TWN-ORG");
    const summary = page.getByRole("region", { name: "TWN-ORG" });

    await expect(summary).toContainText("Hyundai Tucson 2020");
    await expect(summary.getByText("73,000 km")).toBeVisible();
    await expect(summary.getByText("Overall status").locator("xpath=following-sibling::dd")).toHaveText(
      STATUS_LABEL[SEED_EXPECTATIONS["TWN-ORG"].overallStatus],
    );

    // The next maintenance: a real date, an estimated mileage and the grouped parts, as the API computes them.
    const api = await send(page.context().request, "GET", `/api/vehicles/${id}`);
    const { nextMaintenance } = (await api.json()) as {
      nextMaintenance: { date: string; overdue: boolean; parts: string[]; estimatedMileageKm: number };
    };
    expect(nextMaintenance.date).toMatch(DATE);
    expect(nextMaintenance.overdue).toBe(SEED_EXPECTATIONS["TWN-ORG"].nextMaintenanceOverdue);
    const next = summary.getByRole("heading", { name: "Next maintenance" }).locator("xpath=following-sibling::dl[1]");
    await expect(next).toContainText(nextMaintenance.date);
    await expect(next).toContainText(`${nextMaintenance.estimatedMileageKm.toLocaleString("en-US")} km`);
    for (const partId of nextMaintenance.parts) {
      const name = MAINTENANCE_CATALOG.find((part) => part.id === partId)?.name ?? "";
      await expect(next).toContainText(name);
    }
    await expect(next).not.toContainText("Overdue");

    await expect(summary).toContainText("Maintenance intervals are generic estimates, not manufacturer data.");
  });

  test("VIEW-01 an overdue next maintenance is flagged", async ({ page }) => {
    await openOwnVehicle(page, "TWN-RED");
    const summary = page.getByRole("region", { name: "TWN-RED" });
    await expect(summary.getByText("Overall status").locator("xpath=following-sibling::dd")).toHaveText("Red");
    expect(SEED_EXPECTATIONS["TWN-RED"].nextMaintenanceOverdue).toBe(true);
    await expect(summary.getByText("Overdue").first()).toBeVisible();
  });

  for (const plate of ["TWN-ORG", "TWN-RED"]) {
    test(`VIEW-02 ${plate} lists 8 parts, each with its name, status as text and usage percentage`, async ({ page }) => {
      await openOwnVehicle(page, plate);
      const items = partsList(page).getByRole("listitem");
      await expect(items).toHaveCount(8);

      for (const [index, part] of MAINTENANCE_CATALOG.entries()) {
        const item = items.nth(index);
        const expected = STATUS_LABEL[SEED_EXPECTATIONS[plate].parts[part.id]];
        await expect(item.getByRole("button", { name: part.name, exact: true })).toBeVisible();
        await expect(item, part.name).toContainText(expected);
        for (const other of Object.values(STATUS_LABEL).filter((label) => label !== expected)) {
          await expect(item, `${part.name} is not ${other}`).not.toContainText(other);
        }
        await expect(item).toContainText(/\d+% used/);
      }
    });
  }

  test("VIEW-04 and VIEW-05 selecting a part in the list shows its details, and the model highlights it", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await primitiveModel(page);
    await openOwnVehicle(page, "TWN-ORG");
    await expect(detailPanel(page)).toContainText("Select a part to see its details.");

    await partsList(page).getByRole("button", { name: "Brake pads", exact: true }).click();
    await expect(detailPanel(page).getByRole("heading", { name: "Brake pads" })).toBeVisible();
    await expect(detailPanel(page)).toContainText("Orange");
    await expect(detailPanel(page)).toContainText(/\d+%/);
    await expect(detailPanel(page)).toContainText(/(km left|km overdue)/);
    await expect(detailPanel(page)).toContainText(/(days? left|days? overdue)/);
    await expect(detailPanel(page).getByText(DATE)).toBeVisible();
    await expect(hotspot(page, "Brake pads", "orange")).toHaveAttribute("aria-pressed", "true");

    // VIEW-05: another part from the list replaces the panel and moves the highlight.
    await partsList(page).getByRole("button", { name: "Engine oil", exact: true }).click();
    await expect(detailPanel(page).getByRole("heading", { name: "Engine oil" })).toBeVisible();
    await expect(hotspot(page, "Engine oil", "green")).toHaveAttribute("aria-pressed", "true");
    await expect(hotspot(page, "Brake pads", "orange")).toHaveAttribute("aria-pressed", "false");
  });

  test("VIEW-04 clicking a part zone on the 3D model opens its details", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await primitiveModel(page);
    await openOwnVehicle(page, "TWN-ORG");

    await expect(model3D(page).locator("canvas")).toBeVisible();
    await hotspot(page, "Brake pads", "orange").click();
    await expect(detailPanel(page).getByRole("heading", { name: "Brake pads" })).toBeVisible();
    await expect(detailPanel(page)).toContainText("Orange");
    await expect(detailPanel(page)).toContainText(/\d+%/);
    await expect(detailPanel(page).getByText(DATE)).toBeVisible();
  });

  // TWN-ORG (a Hyundai Tucson) is shown on the primitive model here (its shell file is made to fail); TWN-GRN
  // (a Toyota Corolla) shows the GLB shell. Both turn with the same camera rig. The shell offers one hotspot per system, so
  // its rotation is measured on the wheels system and a part is reached by entering that system first;
  // the primitive model keeps a hotspot on every part and is measured on Tires.
  for (const [plate, source] of [
    ["TWN-ORG", "primitive"],
    ["TWN-GRN", "glb"],
  ] as const) {
    test(`VIEW-04 the ${source} model rotates and pauses when a part zone is clicked (${plate})`, async ({ page }) => {
      if (source === "primitive") await primitiveModel(page);
      await openOwnVehicle(page, plate);
      await expect(model3D(page).locator("canvas")).toBeVisible();
      await expect(model3D(page)).toHaveAttribute("data-model-source", source, { timeout: MODEL_TIMEOUT });
      await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });
      const probe = rotationProbe(page, plate, source);
      await expect(probe).toBeAttached();

      // Rotating: the hotspot's screen position keeps changing. (A click cannot target a moving
      // element, so the zone is activated with a dispatched click, which is what the button handles.)
      const rotating = await position(probe);
      await expect.poll(() => position(probe), { message: "the model rotates", intervals: [300] }).not.toBe(rotating);

      if (source === "glb") {
        // A part zone lives inside its system: enter the wheels, pick the brake pads, then go back to the overview.
        await systemHotspot(page, "Wheels and brakes").dispatchEvent("click");
        await seededHotspot(page, plate, "brake-pads").dispatchEvent("click");
        await expect(detailPanel(page).getByRole("heading", { name: "Brake pads" })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
      } else {
        await seededHotspot(page, plate, "brake-pads").dispatchEvent("click");
        await expect(detailPanel(page).getByRole("heading", { name: "Brake pads" })).toBeVisible();
      }

      // The camera rig stops turning on the next frame and its damping settles; afterwards the position no longer changes.
      await expectStillOverTime(probe, "the model stays still after a selection");
    });
  }

  test("VIEW-03 the Corolla and the Tucson each show their own shell, with a hotspot per system", async ({ page }) => {
    await openOwnVehicle(page, "TWN-GRN");
    await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });
    await expect(model3D(page)).toHaveAttribute("data-model-source", "glb", { timeout: MODEL_TIMEOUT });
    await expect(model3D(page)).toHaveAttribute("data-shell", "sedan-corolla");
    // The shell offers one hotspot per system, not one per part (VIEW-19).
    await expect(model3D(page).getByRole("button")).toHaveCount(2);
    await expect(systemHotspot(page, "Engine bay")).toBeVisible();
    await expect(systemHotspot(page, "Wheels and brakes")).toBeVisible();

    await openOwnVehicle(page, "TWN-ORG");
    await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });
    await expect(model3D(page)).toHaveAttribute("data-model-source", "glb", { timeout: MODEL_TIMEOUT });
    await expect(model3D(page)).toHaveAttribute("data-shell", "suv-tucson");
    await expect(model3D(page).getByRole("button")).toHaveCount(2);
  });

  test("VIEW-44 the loading message is announced while the model loads, the list works meanwhile, and the message goes away when ready", async ({
    page,
  }) => {
    // Hold the shell file back so the loading state can be observed, then let it through.
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/models/sedan-corolla.glb", async (route) => {
      await gate;
      await route.continue();
    });

    // `open` waits for the network to go idle, which a held request prevents.
    const id = await ownVehicleId(page.context().request, "TWN-GRN");
    await page.goto(`/vehicles/${id}`, { waitUntil: "domcontentloaded" });
    await expect(model3D(page).getByRole("status")).toHaveText("Loading 3D model...");
    await expect(model3D(page), "the stage is busy while the files load").toHaveAttribute("aria-busy", "true");
    await expect(partsList(page).getByRole("listitem")).toHaveCount(8);
    await partsList(page).getByRole("button", { name: "Tires", exact: true }).click();
    await expect(detailPanel(page).getByRole("heading", { name: "Tires" })).toBeVisible();

    release();
    await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });
    await expect(model3D(page).getByRole("status")).toHaveCount(0);
    await expect(model3D(page), "the stage is no longer busy once the model is ready").toHaveAttribute("aria-busy", "false");
  });

  test("VIEW-13 and ASSET-15 when every model file fails to load the primitive model is shown and the page has no errors", async ({ page }) => {
    const problems = collectProblems(page, { allowedAbort: /\/models\// });
    await page.route("**/models/*.glb", (route) => route.abort());

    await openOwnVehicle(page, "TWN-GRN");

    await expect(model3D(page)).toHaveAttribute("data-model-source", "primitive", { timeout: MODEL_TIMEOUT });
    await expect(model3D(page).locator("canvas")).toBeVisible();
    await expect(partsList(page).getByRole("listitem")).toHaveCount(8);
    await expect(model3D(page).getByRole("status")).toHaveCount(0);
    await expect(model3D(page)).toHaveAttribute("aria-busy", "false");
    expect(problems, "no page errors and no console errors besides the aborted request").toEqual([]);
  });

  test("VIEW-15 every part is still reachable on the primitive model after a load error, with no system or focus control", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/models/*.glb", (route) => route.abort());
    await openOwnVehicle(page, "TWN-GRN");
    await expect(model3D(page)).toHaveAttribute("data-model-source", "primitive", { timeout: MODEL_TIMEOUT });

    await expect(model3D(page).getByRole("button")).toHaveCount(8);
    for (const part of MAINTENANCE_CATALOG) {
      await seededHotspot(page, "TWN-GRN", part.id).click();
      await expect(detailPanel(page).getByRole("heading", { name: part.name })).toBeVisible();
    }
    await expect(page.getByRole("button", { name: /overview|back to|system/i })).toHaveCount(0);
  });

  test("ASSET-16 and VIEW-14 when only the engine bay file fails the primitive model replaces the partial model", async ({ page }) => {
    const problems = collectProblems(page, { allowedAbort: /\/models\/engine-bay\.glb/ });
    await page.route("**/models/engine-bay.glb", (route) => route.abort());

    await openOwnVehicle(page, "TWN-GRN");

    await expect(model3D(page)).toHaveAttribute("data-model-source", "primitive", { timeout: MODEL_TIMEOUT });
    await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });
    await expect(model3D(page).getByRole("button")).toHaveCount(8);
    expect(problems, "no page errors and no console errors besides the aborted request").toEqual([]);
  });

  test("ASSET-38 every model and decoder request of the Corolla page goes to the application's own origin", async ({ page }) => {
    const urls: string[] = [];
    page.on("request", (request) => urls.push(request.url()));

    await openOwnVehicle(page, "TWN-GRN");
    await expect(model3D(page)).toHaveAttribute("data-model-source", "glb", { timeout: MODEL_TIMEOUT });
    await page.waitForLoadState("networkidle");

    const requested = urls.filter((url) => !/^(data|blob):/.test(url));
    const glbs = requested.filter((url) => /\.glb(\?|$)/.test(url)).map((url) => new URL(url).pathname);
    expect(glbs.sort(), "the shell and both assemblies are requested").toEqual(["/models/engine-bay.glb", "/models/sedan-corolla.glb", "/models/wheel-brake.glb"]);
    expect(
      requested.filter((url) => new URL(url).origin !== ORIGIN),
      "no request leaves the application's origin",
    ).toEqual([]);
  });

  test("VIEW-16 the 2D diagram offers no system hotspot, fade or focus control", async ({ page }) => {
    await withoutWebGL(page);
    await openOwnVehicle(page, "TWN-GRN");
    const diagram = page.getByRole("group", { name: "Vehicle diagram" });
    await expect(diagram).toBeVisible();

    await partsList(page).getByRole("button", { name: "Engine oil", exact: true }).click();

    await expect(diagram.getByRole("button", { name: /^Engine oil:/ })).toHaveAttribute("aria-pressed", "true");
    await expect(detailPanel(page).getByRole("heading", { name: "Engine oil" })).toBeVisible();
    await expect(diagram.getByRole("button")).toHaveCount(8);
    await expect(page.getByRole("button", { name: /overview|back to|system/i })).toHaveCount(0);
    await expect(page.locator("[data-model-source]")).toHaveCount(0);
  });

  test("VIEW-06 and ASSET-17 without WebGL a 2D diagram with 8 colored zones is shown, no model file is requested and the page has no errors", async ({ page }) => {
    const problems = collectProblems(page);
    const glbRequests: string[] = [];
    page.on("request", (request) => {
      if (/\.glb(\?|$)/.test(request.url())) glbRequests.push(request.url());
    });
    await withoutWebGL(page);

    await openOwnVehicle(page, "TWN-ORG");
    const diagram = page.getByRole("group", { name: "Vehicle diagram" });
    await expect(diagram).toBeVisible();
    await expect(model3D(page)).toHaveCount(0);

    const zones = diagram.getByRole("button");
    await expect(zones).toHaveCount(8);
    for (const part of MAINTENANCE_CATALOG) {
      const status = SEED_EXPECTATIONS["TWN-ORG"].parts[part.id];
      const zone = diagram.getByRole("button", { name: `${part.name}: ${STATUS_LABEL[status]}` });
      await expect(zone).toHaveAttribute("data-status", status);
    }

    // The zones are clickable, like the 3D hotspots.
    await diagram.getByRole("button", { name: "Brake pads: Orange" }).click();
    await expect(detailPanel(page).getByRole("heading", { name: "Brake pads" })).toBeVisible();
    expect(problems, "no page or console errors").toEqual([]);
    expect(glbRequests, "ASSET-17 no model file is requested without WebGL").toEqual([]);
  });

  for (const [plate, source] of [
    ["TWN-ORG", "primitive"],
    ["TWN-GRN", "glb"],
  ] as const) {
    test(`VIEW-07 with reduced motion the model is shown without auto-rotation (${plate})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      if (source === "primitive") await primitiveModel(page);
      await openOwnVehicle(page, plate);
      await expect(model3D(page).locator("canvas")).toBeVisible();
      await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });

      const tires = rotationProbe(page, plate, source);
      await expect(tires).toBeAttached();
      // Let the first frames and the controls' damping settle, then watch it stay put.
      await expectStillOverTime(tires, "with reduced motion the model does not turn");
    });
  }
});
