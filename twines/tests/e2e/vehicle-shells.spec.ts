import type { Page } from "@playwright/test";
import { SEED_EXPECTATIONS } from "../../prisma/seed-data";
import type { HealthStatus } from "../../src/domain/part-health/health-estimator";
import { seedOwnerAccount, seedOwnerTwoAccount } from "./support/accounts";
import { openOwnVehicle, signInApi } from "./support/app";
import { expect, test } from "./support/test";
import { MODEL_TIMEOUT } from "./support/viewer";

const STATUS_LABEL: Record<HealthStatus, string> = { green: "Green", yellow: "Yellow", orange: "Orange", red: "Red" };
const SEVERITY: readonly HealthStatus[] = ["green", "yellow", "orange", "red"];

/** The parts of each system, as the production manifest groups them. */
const SYSTEMS = [
  { label: "Engine bay", parts: ["engine-oil", "oil-filter", "air-filter", "spark-plugs", "coolant", "battery"] },
  { label: "Wheels and brakes", parts: ["tires", "brake-pads"] },
] as const;

/** Every seeded vehicle with the shell the manifest must resolve for it (ASSET-10 and ASSET-11). */
const SEEDED = [
  { plate: "TWN-GRN", shell: "sedan-corolla", owner: "one" },
  { plate: "TWN-YLW", shell: "hatchback-fit", owner: "one" },
  { plate: "TWN-ORG", shell: "suv-tucson", owner: "one" },
  { plate: "TWN-RED", shell: "pickup-hilux", owner: "one" },
  { plate: "TWN-OVR", shell: "sedan-generic", owner: "one" },
  { plate: "TWN-OTH", shell: "hatchback-generic", owner: "two" },
] as const;

const model3D = (page: Page) => page.getByRole("group", { name: "Vehicle 3D model" });
const systemHotspot = (page: Page, label: string) => model3D(page).getByRole("button", { name: new RegExp(`^${label}`) });
const partHotspots = (page: Page) => model3D(page).locator("button[aria-pressed]");

/** The worst status among `parts` of the seeded vehicle `plate`, as the API computes it. */
function worstOf(plate: string, parts: readonly string[]): HealthStatus {
  const statuses = parts.map((part) => (SEED_EXPECTATIONS[plate].parts as Record<string, HealthStatus>)[part]);
  return statuses.reduce((worst, status) => (SEVERITY.indexOf(status) > SEVERITY.indexOf(worst) ? status : worst), "green" as HealthStatus);
}

async function openModel(page: Page, plate: string, shell: string, owner: "one" | "two") {
  await signInApi(page.context().request, owner === "one" ? seedOwnerAccount() : seedOwnerTwoAccount());
  await openOwnVehicle(page, plate);
  await expect(model3D(page)).toHaveAttribute("data-model-source", "glb", { timeout: MODEL_TIMEOUT });
  await expect(model3D(page)).toHaveAttribute("data-model-ready", "true", { timeout: MODEL_TIMEOUT });
  await expect(model3D(page)).toHaveAttribute("data-shell", shell);
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test.describe("the shell of every seeded vehicle", () => {
  for (const { plate, shell, owner } of SEEDED) {
    test(`ASSET-10, ASSET-11 and VIEW-03 ${plate} shows the ${shell} shell as a GLB model`, async ({ page }) => {
      await openModel(page, plate, shell, owner);

      await expect(systemHotspot(page, "Engine bay")).toBeVisible();
      await expect(systemHotspot(page, "Wheels and brakes")).toBeVisible();
    });

    test(`VIEW-31 and VIEW-34 ${plate} marks each system with the worst status of its parts, and opens both systems on the ${shell} shell`, async ({ page }) => {
      await openModel(page, plate, shell, owner);

      for (const { label, parts } of SYSTEMS) {
        const worst = worstOf(plate, parts);
        const hotspot = systemHotspot(page, label);
        if (worst === "green") {
          await expect(hotspot).toHaveAttribute("aria-label", label);
        } else {
          await expect(hotspot).toHaveAttribute("aria-label", `${label}, attention: ${STATUS_LABEL[worst]}`);
          await expect(hotspot.getByText(STATUS_LABEL[worst], { exact: true })).toBeVisible();
          await expect(hotspot.locator(`[data-status='${worst}']`)).toBeVisible();
        }

        await hotspot.click();
        await expect(model3D(page)).toHaveAttribute("data-focus-phase", "focused");
        await expect(partHotspots(page)).toHaveCount(parts.length);
        await page.keyboard.press("Escape");
        await expect(model3D(page)).toHaveAttribute("data-focus-phase", "idle");
      }
    });
  }
});
