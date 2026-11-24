import { Component, type ReactNode } from "react";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadVehicleAssets } from "@/components/vehicle-health/three/load-vehicle-assets";
import { useVehicleAssets } from "@/components/vehicle-health/three/useVehicleAssets";

vi.mock("@/components/vehicle-health/three/load-vehicle-assets", () => ({ loadVehicleAssets: vi.fn() }));

const SHELL = "/models/sedan-corolla.glb";
const BAY = "/models/engine-bay.glb";
const shellGltf = { scene: { name: "shell" } } as unknown as GLTF;
const bayGltf = { scene: { name: "bay" } } as unknown as GLTF;

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.mocked(loadVehicleAssets).mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useVehicleAssets", () => {
  it("starts as loading and becomes ready with every file, keyed by URL", async () => {
    const pending = deferred<GLTF[]>();
    vi.mocked(loadVehicleAssets).mockReturnValue(pending.promise);

    const { result } = renderHook(() => useVehicleAssets([SHELL, BAY]));
    expect(result.current).toEqual({ status: "loading" });
    expect(loadVehicleAssets).toHaveBeenCalledExactlyOnceWith([SHELL, BAY]);

    await act(async () => pending.resolve([shellGltf, bayGltf]));

    expect(result.current).toEqual({ status: "ready", gltfs: { [SHELL]: shellGltf, [BAY]: bayGltf } });
  });

  it("ASSET-15 reports an error when the shell request is rejected", async () => {
    vi.mocked(loadVehicleAssets).mockRejectedValue(new Error("shell aborted"));

    const { result } = renderHook(() => useVehicleAssets([SHELL, BAY]));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current).toEqual({ status: "error" });
  });

  it("ASSET-16 and VIEW-14 report an error, never a partial model, when only an assembly is rejected", async () => {
    // The loader rejects as a whole when any file fails, even though the shell itself loaded.
    vi.mocked(loadVehicleAssets).mockRejectedValue(new Error("engine-bay aborted"));

    const { result } = renderHook(() => useVehicleAssets([SHELL, BAY]));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current).not.toHaveProperty("gltfs");
  });

  it("VIEW-13 never lets a failed download reach an error boundary or the console", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const caught = vi.fn();
    class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
      state = { failed: false };
      static getDerivedStateFromError() {
        return { failed: true };
      }
      componentDidCatch(error: Error) {
        caught(error);
      }
      render() {
        return this.state.failed ? <p>boundary</p> : this.props.children;
      }
    }
    function Probe() {
      return <p>status: {useVehicleAssets([SHELL]).status}</p>;
    }
    vi.mocked(loadVehicleAssets).mockRejectedValue(new Error("aborted"));

    render(
      <Boundary>
        <Probe />
      </Boundary>,
    );

    await waitFor(() => expect(screen.getByText("status: error")).toBeInTheDocument());
    expect(caught).not.toHaveBeenCalled();
    expect(screen.queryByText("boundary")).not.toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("goes back to loading when the files to load change, and does not keep a stale result", async () => {
    const first = deferred<GLTF[]>();
    const second = deferred<GLTF[]>();
    vi.mocked(loadVehicleAssets).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const { result, rerender } = renderHook(({ urls }) => useVehicleAssets(urls), { initialProps: { urls: [SHELL] } });
    await act(async () => first.resolve([shellGltf]));
    expect(result.current.status).toBe("ready");

    rerender({ urls: [BAY] });
    expect(result.current).toEqual({ status: "loading" });

    await act(async () => second.resolve([bayGltf]));
    expect(result.current).toEqual({ status: "ready", gltfs: { [BAY]: bayGltf } });
  });

  it("does not request again when the same URLs are passed as a new array", async () => {
    vi.mocked(loadVehicleAssets).mockResolvedValue([shellGltf]);

    const { result, rerender } = renderHook(({ urls }) => useVehicleAssets(urls), { initialProps: { urls: [SHELL] } });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    rerender({ urls: [SHELL] });

    expect(loadVehicleAssets).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("ready");
  });

  it("ignores a result that arrives after the component unmounted", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const pending = deferred<GLTF[]>();
    vi.mocked(loadVehicleAssets).mockReturnValue(pending.promise);

    const { unmount } = renderHook(() => useVehicleAssets([SHELL]));
    unmount();
    await act(async () => pending.resolve([shellGltf]));

    expect(consoleError).not.toHaveBeenCalled();
  });

  it("is ready at once with no files to load, so a vehicle without a shell never waits", async () => {
    vi.mocked(loadVehicleAssets).mockResolvedValue([]);

    const { result } = renderHook(() => useVehicleAssets([]));

    await waitFor(() => expect(result.current).toEqual({ status: "ready", gltfs: {} }));
  });
});
