import type { Page } from "@playwright/test";
import { SEED_EXPECTATIONS } from "../../prisma/seed-data";
import { MAINTENANCE_CATALOG } from "../../src/domain/part-health/catalog";
import { seedOwnerAccount, technicianAccount } from "./support/accounts";
import { open, openOwnVehicle, registerVehicle, send, signInApi, signUpOwner } from "./support/app";
import { expect, test } from "./support/test";
import { MODEL_TIMEOUT, expectStillOverTime, position, waitUntilStill } from "./support/viewer";

const STATUS_LABEL = { green: "Green", yellow: "Yellow", orange: "Orange", red: "Red" } as const;

const partsList = (page: Page) => page.getByRole("list", { name: "Vehicle parts" });
const detailPanel = (page: Page) => page.getByRole("region", { name: "Part details" });
const model3D = (page: Page) => page.getByRole("group", { name: "Vehicle 3D model" });

/** A system hotspot: named with its label first, then the attention status and the selected part when they apply. */
const systemHotspot = (page: Page, label: "Engine bay" | "Wheels and brakes") => model3D(page).getByRole("button", { name: new RegExp(`^${label}`) });
/** Every part hotspot on the model (a system hotspot is an `aria-expanded` button, a part hotspot an `aria-pressed` one). */
const partHotspots = (page: Page) => model3D(page).locator("button[aria-pressed]");
const backControl = (page: Page) => model3D(page).getByRole("button", { name: "Back to overview" });
const partHotspot = (page: Page, name: string) => model3D(page).getByRole("button", { name: new RegExp(`^${name}:`) });

/** Opens a shell vehicle and waits until its model is on screen. */
async function openModel(page: Page, plate: string, shell: string) {
  await openOwnVehicle(page, plate);
  await expect(model3D(page)).toHaveAttribute("data-model-source", "glb", { timeout: MODEL_TIMEOUT });
  await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });
  await expect(model3D(page)).toHaveAttribute("data-shell", shell);
}

async function enter(page: Page, label: "Engine bay" | "Wheels and brakes") {
  await systemHotspot(page, label).click();
  await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
}

/** Starts recording every change of the stage's `data-focus-phase` with its time, for the transition-length checks. */
async function recordPhases(page: Page) {
  await model3D(page).evaluate((stage) => {
    const log: { phase: string | null; at: number }[] = [{ phase: stage.getAttribute("data-focus-phase"), at: performance.now() }];
    new MutationObserver(() => log.push({ phase: stage.getAttribute("data-focus-phase"), at: performance.now() })).observe(stage, {
      attributes: true,
      attributeFilter: ["data-focus-phase"],
    });
    (window as unknown as { __phases: typeof log }).__phases = log;
  });
}

/** How long the stage stayed in `phase` the first time it entered it, in milliseconds, or null if it never did. */
async function timeInPhase(page: Page, phase: string): Promise<number | null> {
  return page.evaluate((wanted) => {
    const log = (window as unknown as { __phases: { phase: string | null; at: number }[] }).__phases;
    const index = log.findIndex((entry) => entry.phase === wanted);
    return index === -1 ? null : (log[index + 1]?.at ?? performance.now()) - log[index].at;
  }, phase);
}

test.beforeEach(async ({ page }) => {
  await signInApi(page.context().request, seedOwnerAccount());
});

test.describe("system drill-down", () => {
  test("VIEW-19 the overview offers one hotspot per system, each with an accessible name that includes the system label", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");

    await expect(model3D(page).getByRole("button")).toHaveCount(2);
    await expect(systemHotspot(page, "Engine bay")).toBeVisible();
    await expect(systemHotspot(page, "Wheels and brakes")).toBeVisible();
    await expect(partHotspots(page)).toHaveCount(0);
  });

  test("VIEW-20 and VIEW-23 clicking the engine-bay hotspot enters it: its 6 part hotspots are offered and no other system is", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");

    await systemHotspot(page, "Engine bay").click();

    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
    await expect(partHotspots(page)).toHaveCount(6);
    for (const name of ["Engine oil", "Oil filter", "Air filter", "Spark plugs", "Coolant", "Battery"]) {
      await expect(partHotspot(page, name)).toBeVisible();
    }
    await expect(model3D(page).getByRole("button", { name: /^Wheels and brakes/ })).toHaveCount(0);
    await expect(model3D(page).getByRole("button", { name: /^Engine bay/ })).toHaveCount(0);
    await expect(backControl(page)).toBeVisible();
  });

  for (const key of ["Enter", "Space"] as const) {
    test(`VIEW-21 pressing ${key} on the wheels hotspot enters the wheels: the tires and the brake pads are selectable`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openModel(page, "TWN-GRN", "sedan-corolla");

      await systemHotspot(page, "Wheels and brakes").focus();
      await page.keyboard.press(key);

      await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
      await expect(partHotspots(page)).toHaveCount(2);
      await expect(partHotspot(page, "Tires")).toBeVisible();
      await expect(partHotspot(page, "Brake pads")).toBeVisible();
    });
  }

  test("VIEW-24 Escape leaves the system: the overview and the system hotspots come back", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");
    await enter(page, "Engine bay");

    await page.keyboard.press("Escape");

    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    await expect(systemHotspot(page, "Engine bay")).toBeVisible();
    await expect(systemHotspot(page, "Wheels and brakes")).toBeVisible();
    await expect(partHotspots(page)).toHaveCount(0);
    await expect(backControl(page)).toHaveCount(0);
  });

  test("VIEW-24 Escape in the overview changes nothing", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");

    await page.keyboard.press("Escape");

    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    await expect(model3D(page).getByRole("button")).toHaveCount(2);
  });

  test("VIEW-25 the back control leaves the system with the mouse and with the keyboard, and it is reachable with Tab", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");

    // Mouse.
    await enter(page, "Engine bay");
    await backControl(page).click();
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    await expect(systemHotspot(page, "Engine bay")).toBeVisible();

    // Keyboard: leave focus where the system took it, move away with Tab and come back with Shift+Tab.
    await enter(page, "Wheels and brakes");
    await expect(backControl(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(backControl(page)).not.toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(backControl(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
  });

  test("VIEW-30 keyboard focus moves to the back control on entering and returns to the system hotspot after Escape and after the back control", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");

    await systemHotspot(page, "Engine bay").focus();
    await page.keyboard.press("Enter");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
    await expect(backControl(page)).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    await expect(systemHotspot(page, "Engine bay")).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(backControl(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    await expect(systemHotspot(page, "Engine bay")).toBeFocused();
  });

  test("VIEW-05 and VIEW-37 selecting engine oil in the list leaves the system closed and marks the engine-bay hotspot, in its text and its name", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");
    await expect(model3D(page).getByText("Selected part inside")).toHaveCount(0);

    await partsList(page).getByRole("button", { name: "Engine oil", exact: true }).click();

    await expect(detailPanel(page).getByRole("heading", { name: "Engine oil" })).toBeVisible();
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    await expect(backControl(page)).toHaveCount(0);
    const engine = systemHotspot(page, "Engine bay");
    await expect(engine).toHaveAttribute("aria-expanded", "false");
    await expect(engine).toHaveAttribute("aria-label", "Engine bay, contains the selected part: Engine oil");
    await expect(engine.getByText("Selected part inside")).toBeVisible();
    await expect(systemHotspot(page, "Wheels and brakes").getByText("Selected part inside")).toHaveCount(0);
  });

  test("VIEW-39 the marker follows the selection from the engine bay to the wheels", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");

    await partsList(page).getByRole("button", { name: "Engine oil", exact: true }).click();
    await expect(systemHotspot(page, "Engine bay").getByText("Selected part inside")).toBeVisible();

    await partsList(page).getByRole("button", { name: "Brake pads", exact: true }).click();

    await expect(systemHotspot(page, "Wheels and brakes").getByText("Selected part inside")).toBeVisible();
    await expect(systemHotspot(page, "Wheels and brakes")).toHaveAttribute("aria-label", "Wheels and brakes, contains the selected part: Brake pads");
    await expect(systemHotspot(page, "Engine bay").getByText("Selected part inside")).toHaveCount(0);
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
  });

  test("VIEW-17 with reduced motion the transitions take one camera step, and nothing auto-rotates", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");
    const wheels = systemHotspot(page, "Wheels and brakes");
    const home = await position(wheels);
    await recordPhases(page);

    await wheels.click();
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
    // The phase still passes through `focusing` for the one step that places the camera, but never for a travelling animation.
    expect(await timeInPhase(page, "focusing"), "reduced motion: the enter transition is a single step").toBeLessThan(250);

    await page.keyboard.press("Escape");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    expect(await timeInPhase(page, "exiting"), "reduced motion: the exit transition is a single step").toBeLessThan(250);

    // The camera is back where it started and stays there: no auto-rotation before, during or after.
    await waitUntilStill(wheels, "the camera settles after leaving");
    expect(await position(wheels), "no auto-rotation after leaving").toBe(home);
    await expectStillOverTime(wheels, "no auto-rotation after leaving");
  });

  test("VIEW-17 without reduced motion the same transition is an animation (the control for the previous case)", async ({ page }) => {
    await openModel(page, "TWN-GRN", "sedan-corolla");
    await recordPhases(page);

    // The model turns in the overview, so the hotspot cannot be clicked at a position; Enter on the focused button can.
    await systemHotspot(page, "Wheels and brakes").focus();
    await page.keyboard.press("Enter");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");

    expect(await timeInPhase(page, "focusing"), "the enter transition travels for a while").toBeGreaterThan(250);
  });

  test("VIEW-28 rotation pauses while a system is focused and resumes after leaving with nothing selected, but not with a part selected", async ({ page }) => {
    await openModel(page, "TWN-GRN", "sedan-corolla");
    const wheels = systemHotspot(page, "Wheels and brakes");
    const rotating = await position(wheels);
    await expect.poll(() => position(wheels), { message: "the model rotates in the overview", intervals: [300] }).not.toBe(rotating);

    // Focused: paused. The tires hotspot (a part hotspot of the focused wheels) does not move.
    await wheels.focus();
    await page.keyboard.press("Enter");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
    await expectStillOverTime(partHotspot(page, "Tires"), "no rotation while focused");

    // Left with nothing selected: rotation resumes.
    await page.keyboard.press("Escape");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    const resumed = await position(wheels);
    await expect.poll(() => position(wheels), { message: "rotation resumes after leaving", intervals: [300], timeout: 8000 }).not.toBe(resumed);

    // Left with a part selected: rotation stays paused.
    await wheels.focus();
    await page.keyboard.press("Enter");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
    await partHotspot(page, "Tires").click();
    await expect(detailPanel(page).getByRole("heading", { name: "Tires" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    await expectStillOverTime(wheels, "rotation stays paused with a part selected");
  });

  test("VIEW-30 and VIEW-42 Tab walks the back control, then every part hotspot of the focused system, then leaves the model", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");
    await systemHotspot(page, "Engine bay").focus();
    await page.keyboard.press("Enter");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "");

    await expect.poll(focused, { message: "focus moves to the back control when a system opens" }).toBe("Back to overview");
    const walked: string[] = [];
    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.press("Tab");
      walked.push(await focused());
    }

    expect(walked).toEqual(["Engine oil: Green", "Oil filter: Green", "Air filter: Green", "Battery: Green", "Coolant: Green", "Spark plugs: Green"]);
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.querySelector('[role="group"][aria-label="Vehicle 3D model"]')?.contains(document.activeElement)), "Tab leaves the model after its last hotspot").toBe(false);
  });

  test("VIEW-30 a screen reader is told which system opened and that the overview is back", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");
    const announcement = model3D(page).locator('[aria-live="polite"]');
    await expect(announcement).toHaveText("");

    await systemHotspot(page, "Engine bay").click();
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
    await expect(announcement).toHaveText("Engine bay opened: 6 parts can be selected. Press Escape or use the Back to overview button to return.");

    await page.keyboard.press("Escape");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
    await expect(announcement).toHaveText("Back to the overview.");
  });

  test("16.10 the engine-oil and spark-plugs hotspots can each be reached with a real mouse click in the engine bay", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");
    await enter(page, "Engine bay");

    for (const name of ["Engine oil", "Spark plugs", "Engine oil", "Oil filter", "Air filter", "Coolant", "Battery"]) {
      const hotspot = partHotspot(page, name);
      const box = await hotspot.boundingBox();
      if (!box) throw new Error(`no box for the ${name} hotspot`);
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      // The element on top at the center of the button is the button itself, so a mouse click lands on it.
      const top = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.getAttribute("aria-label") ?? null, [x, y]);
      expect(top, `what is on top at the center of the ${name} hotspot`).toBe(await hotspot.getAttribute("aria-label"));

      await page.mouse.click(x, y);

      await expect(detailPanel(page).getByRole("heading", { name })).toBeVisible();
      await expect(hotspot).toHaveAttribute("aria-pressed", "true");
    }
  });
});

test.describe("system attention indicator", () => {
  test("VIEW-33 no attention indicator when every part of the system is Green (TWN-GRN)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-GRN", "sedan-corolla");

    for (const label of ["Engine bay", "Wheels and brakes"] as const) {
      await expect(systemHotspot(page, label)).toHaveAttribute("aria-label", label);
      for (const status of Object.values(STATUS_LABEL)) await expect(systemHotspot(page, label).getByText(status, { exact: true })).toHaveCount(0);
    }
  });

  test("ASSET-11, VIEW-31 and VIEW-35 the Nissan Sentra gets the generic sedan shell and its engine bay shows the worst status as text, in color and in its name", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-OVR", "sedan-generic");

    const engine = systemHotspot(page, "Engine bay");
    await expect(engine).toHaveAttribute("aria-label", "Engine bay, attention: Red");
    await expect(engine.getByText("Red", { exact: true })).toBeVisible();
    await expect(engine.locator("[data-status='red']")).toBeVisible();
    // The wheels of that vehicle are all Green, so only the engine bay carries an indicator.
    await expect(systemHotspot(page, "Wheels and brakes")).toHaveAttribute("aria-label", "Wheels and brakes");
  });

  test("ASSET-11 the generic sedan shell supports the same drill-down: the engine bay and the wheels open on it", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-OVR", "sedan-generic");

    await enter(page, "Engine bay");
    await expect(partHotspots(page)).toHaveCount(6);
    await expect(partHotspot(page, "Battery")).toHaveAttribute("data-status", "red");
    await page.keyboard.press("Escape");
    await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");

    await enter(page, "Wheels and brakes");
    await expect(partHotspots(page)).toHaveCount(2);
  });

  test("VIEW-36 the indicator leaves the overall status, the parts list and the next maintenance exactly as the API computes them", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openModel(page, "TWN-OVR", "sedan-generic");
    await expect(systemHotspot(page, "Engine bay")).toHaveAttribute("aria-label", "Engine bay, attention: Red");

    const expected = SEED_EXPECTATIONS["TWN-OVR"];
    const summary = page.getByRole("region", { name: "TWN-OVR" });
    await expect(summary.getByText("Overall status").locator("xpath=following-sibling::dd")).toHaveText(STATUS_LABEL[expected.overallStatus]);
    for (const [index, part] of MAINTENANCE_CATALOG.entries()) {
      await expect(partsList(page).getByRole("listitem").nth(index), part.name).toContainText(STATUS_LABEL[expected.parts[part.id]]);
    }

    const id = new URL(page.url()).pathname.split("/").pop() as string;
    const api = await send(page.context().request, "GET", `/api/vehicles/${id}`);
    const { nextMaintenance } = (await api.json()) as { nextMaintenance: { date: string; parts: string[] } };
    const next = summary.getByRole("heading", { name: "Next maintenance" }).locator("xpath=following-sibling::dl[1]");
    await expect(next).toContainText(nextMaintenance.date);
    for (const partId of nextMaintenance.parts) {
      await expect(next).toContainText(MAINTENANCE_CATALOG.find((part) => part.id === partId)?.name ?? partId);
    }
  });

  test("VIEW-34 after a technician records a service the system indicator is recomputed and disappears when every part is Green", async ({ page, newApi }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    // A vehicle created for this test: nothing serviced yet, so every part is Red and both systems show an indicator.
    const owner = await newApi();
    await signUpOwner(owner);
    const vehicle = await registerVehicle(owner, { currentMileageKm: 45_000 });

    await signInApi(page.context().request, technicianAccount());
    await open(page, "/technician");
    await page.getByLabel("Plate").fill(vehicle.plate);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.getByRole("heading", { name: vehicle.plate })).toBeVisible();
    await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });
    const wheels = systemHotspot(page, "Wheels and brakes");
    await expect(wheels).toHaveAttribute("aria-label", "Wheels and brakes, attention: Red");

    // Serviced tires: the brake pads are still Red, so the indicator stays.
    await partsList(page).getByRole("button", { name: "Tires", exact: true }).click();
    await detailPanel(page).getByRole("button", { name: "Mark as serviced" }).click();
    await detailPanel(page).getByLabel("Current mileage (km)").fill("45200");
    await detailPanel(page).getByRole("button", { name: "Confirm service" }).click();
    await expect(detailPanel(page).getByRole("status")).toHaveText("Service recorded");
    await expect(wheels).toHaveAttribute("aria-label", /^Wheels and brakes, attention: Red/);

    // Serviced brake pads: every wheels part is Green, so the indicator goes away. The engine bay still has one.
    await partsList(page).getByRole("button", { name: "Brake pads", exact: true }).click();
    await detailPanel(page).getByRole("button", { name: "Mark as serviced" }).click();
    await detailPanel(page).getByLabel("Current mileage (km)").fill("45300");
    await detailPanel(page).getByRole("button", { name: "Confirm service" }).click();
    await expect(detailPanel(page).getByRole("status")).toHaveText("Service recorded");
    await expect(wheels).toHaveAttribute("aria-label", /^Wheels and brakes(, contains the selected part: Brake pads)?$/);
    for (const status of Object.values(STATUS_LABEL)) await expect(wheels.getByText(status, { exact: true })).toHaveCount(0);
    await expect(systemHotspot(page, "Engine bay")).toHaveAttribute("aria-label", "Engine bay, attention: Red");
  });
});
