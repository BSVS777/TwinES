import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicUser } from "@/application/ports";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT;${path}`);
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/infrastructure/auth/current-user", () => ({ getSessionUser: mocks.getSessionUser }));

const owner: PublicUser = { id: "o1", email: "owner@twines.test", role: "owner" };

afterEach(() => {
  mocks.getSessionUser.mockReset();
  mocks.redirect.mockClear();
});

describe("home page", () => {
  it("sends a visitor without a session straight to the styled sign-in page", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    const { default: Home } = await import("@/app/page");

    await expect(Home()).rejects.toThrow("NEXT_REDIRECT;/sign-in");
  });

  it("sends a signed-in user to their start page", async () => {
    mocks.getSessionUser.mockResolvedValue(owner);
    const { default: Home } = await import("@/app/page");

    await expect(Home()).rejects.toThrow("NEXT_REDIRECT;/vehicles");
  });
});
