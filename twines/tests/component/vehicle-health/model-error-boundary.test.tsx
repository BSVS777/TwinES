import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModelErrorBoundary } from "@/components/vehicle-health/three/ModelErrorBoundary";

function Thrower(): never {
  throw new Error("render failed");
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ModelErrorBoundary", () => {
  it("renders its children when nothing throws", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <ModelErrorBoundary fallback={<p>fallback</p>}>
        <p>model</p>
      </ModelErrorBoundary>,
    );

    expect(screen.getByText("model")).toBeInTheDocument();
    expect(screen.queryByText("fallback")).not.toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("VIEW-13 renders the fallback when a child throws while rendering, and logs only through the console spy", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <ModelErrorBoundary fallback={<p>fallback</p>}>
        <Thrower />
      </ModelErrorBoundary>,
    );

    expect(screen.getByText("fallback")).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();
    for (const call of consoleError.mock.calls) expect(String(call[0]) + String(call[1] ?? "")).toMatch(/render failed|The above error|Error/);
  });

  it("keeps the siblings outside the boundary rendered", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <>
        <p>stage</p>
        <ModelErrorBoundary fallback={<p>fallback</p>}>
          <Thrower />
        </ModelErrorBoundary>
      </>,
    );

    expect(screen.getByText("stage")).toBeInTheDocument();
    expect(screen.getByText("fallback")).toBeInTheDocument();
  });

  it("reports the error to onError once, so the container can note the fallback", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onError = vi.fn();

    render(
      <ModelErrorBoundary fallback={<p>fallback</p>} onError={onError}>
        <Thrower />
      </ModelErrorBoundary>,
    );

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBeInstanceOf(Error);
    expect((onError.mock.calls[0][0] as Error).message).toBe("render failed");
  });
});
