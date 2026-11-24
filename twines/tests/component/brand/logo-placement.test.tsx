import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/auth/app-shell";
import AuthLayout from "@/app/(auth)/layout";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(cleanup);

describe("AppShell", () => {
  it("THEME-32 shows the logo in the shell header", () => {
    render(<AppShell email="owner@twines.test">content</AppShell>);

    const header = screen.getByRole("banner");
    expect(header.querySelector("svg")).not.toBeNull();
  });

  it("THEME-34 hides the logo from assistive technology because the link text already names the product", () => {
    render(<AppShell email="owner@twines.test">content</AppShell>);

    const header = screen.getByRole("banner");
    expect(header.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(within(header).queryByRole("img")).toBeNull();
    expect(within(header).getByRole("link", { name: "TwinES" })).toHaveAttribute("href", "/vehicles");
  });
});

describe("(auth) layout", () => {
  it("THEME-32 shows the logo on the sign-in and sign-up pages", () => {
    const { container } = render(
      <AuthLayout>
        <h1>Sign in</h1>
      </AuthLayout>,
    );

    expect(container.querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("THEME-34 announces the logo as TwinES because no adjacent text names the product", () => {
    render(
      <AuthLayout>
        <h1>Sign in</h1>
      </AuthLayout>,
    );

    expect(screen.getAllByRole("img", { name: "TwinES" })).toHaveLength(1);
  });
});
