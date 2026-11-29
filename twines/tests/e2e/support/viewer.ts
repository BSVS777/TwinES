import { expect, type Locator } from "@playwright/test";

/**
 * How long a test waits for a model to load. The GLBs are small, but a loaded CI machine decodes them
 * and builds the first frame slowly, and a failing wait here shows up as a flaky test, so it is generous.
 */
export const MODEL_TIMEOUT = 30_000;

/** Where an element is on screen, rounded to a pixel; a rotating model moves its hotspots. */
export async function position(target: Locator): Promise<string> {
  const box = await target.boundingBox();
  return box ? `${Math.round(box.x)},${Math.round(box.y)}` : "hidden";
}

/**
 * Waits until an element has stopped moving: three readings in a row at the same screen position. It
 * waits on the element's own state (the camera's damping settles on its own schedule), never a fixed time.
 */
export async function waitUntilStill(target: Locator, message: string, timeout = 10_000): Promise<void> {
  let previous: string | null = null;
  let stillFor = 0;
  await expect
    .poll(
      async () => {
        const now = await position(target);
        stillFor = now === previous ? stillFor + 1 : 0;
        previous = now;
        return stillFor;
      },
      { message, intervals: [250], timeout },
    )
    .toBeGreaterThanOrEqual(3);
}

/**
 * Asserts that an element does not move: after it has settled, it stays at the same position over
 * several readings. A "nothing happens" check has no event to wait for, so it observes for a short bounded window.
 */
export async function expectStillOverTime(target: Locator, message: string, { samples = 4, interval = 250 } = {}): Promise<void> {
  await waitUntilStill(target, `${message} (settling)`);
  const settled = await position(target);
  for (let sample = 0; sample < samples; sample += 1) {
    await target.page().waitForTimeout(interval);
    expect(await position(target), `${message} (reading ${sample + 1})`).toBe(settled);
  }
}
