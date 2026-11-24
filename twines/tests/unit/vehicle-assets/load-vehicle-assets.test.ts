import { beforeEach, describe, expect, it, vi } from "vitest";

// The loader is replaced by a recorder, so these cases cover the cache and the decoder wiring
// without a browser, WebGL or a network.
const loaderState = vi.hoisted(() => ({
  instances: [] as { setMeshoptDecoder: ReturnType<typeof vi.fn>; setDRACOLoader: ReturnType<typeof vi.fn>; setDecoderPath: ReturnType<typeof vi.fn> }[],
  loadAsync: vi.fn(),
}));

vi.mock("three/examples/jsm/loaders/GLTFLoader.js", () => ({
  GLTFLoader: class {
    setMeshoptDecoder = vi.fn();
    setDRACOLoader = vi.fn();
    setDecoderPath = vi.fn();
    loadAsync = loaderState.loadAsync;
    constructor() {
      loaderState.instances.push(this);
    }
  },
}));

vi.mock("three/examples/jsm/libs/meshopt_decoder.module.js", () => ({ MeshoptDecoder: { supported: true, name: "meshopt-stub" } }));

type Module = typeof import("@/components/vehicle-health/three/load-vehicle-assets");

/** A fresh copy of the module, so each case starts with an empty cache. */
async function freshLoader(): Promise<Module> {
  vi.resetModules();
  return import("@/components/vehicle-health/three/load-vehicle-assets");
}

const gltf = (name: string) => ({ scene: { name } });

beforeEach(() => {
  loaderState.instances.length = 0;
  loaderState.loadAsync.mockReset();
});

describe("loadVehicleAsset", () => {
  it("ASSET-15 returns the same promise for the same URL and requests the file once", async () => {
    loaderState.loadAsync.mockResolvedValue(gltf("shell"));
    const { loadVehicleAsset } = await freshLoader();

    const first = loadVehicleAsset("/models/sedan-corolla.glb");
    const second = loadVehicleAsset("/models/sedan-corolla.glb");

    expect(second).toBe(first);
    await expect(first).resolves.toEqual(gltf("shell"));
    expect(loaderState.loadAsync).toHaveBeenCalledExactlyOnceWith("/models/sedan-corolla.glb");
  });

  it("keeps one entry per URL", async () => {
    loaderState.loadAsync.mockImplementation(async (url: string) => gltf(url));
    const { loadVehicleAsset } = await freshLoader();

    const [shell, bay] = await Promise.all([loadVehicleAsset("/models/sedan-corolla.glb"), loadVehicleAsset("/models/engine-bay.glb")]);

    expect(shell).toEqual(gltf("/models/sedan-corolla.glb"));
    expect(bay).toEqual(gltf("/models/engine-bay.glb"));
    expect(loaderState.loadAsync).toHaveBeenCalledTimes(2);
  });

  it("ASSET-15 deletes the entry when the request rejects, so a later mount retries", async () => {
    loaderState.loadAsync.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce(gltf("retry"));
    const { loadVehicleAsset } = await freshLoader();

    await expect(loadVehicleAsset("/models/engine-bay.glb")).rejects.toThrow("network");
    const retry = loadVehicleAsset("/models/engine-bay.glb");

    await expect(retry).resolves.toEqual(gltf("retry"));
    expect(loaderState.loadAsync).toHaveBeenCalledTimes(2);
  });

  it("ASSET-38 registers the bundled meshopt decoder and never configures Draco or a decoder path", async () => {
    loaderState.loadAsync.mockResolvedValue(gltf("shell"));
    const { loadVehicleAsset } = await freshLoader();

    await loadVehicleAsset("/models/sedan-corolla.glb");

    expect(loaderState.instances).toHaveLength(1);
    const [loader] = loaderState.instances;
    expect(loader.setMeshoptDecoder).toHaveBeenCalledExactlyOnceWith({ supported: true, name: "meshopt-stub" });
    expect(loader.setDRACOLoader).not.toHaveBeenCalled();
    expect(loader.setDecoderPath).not.toHaveBeenCalled();
  });

  it("shares one configured loader between files", async () => {
    loaderState.loadAsync.mockResolvedValue(gltf("any"));
    const { loadVehicleAsset } = await freshLoader();

    await Promise.all([loadVehicleAsset("/models/a.glb"), loadVehicleAsset("/models/b.glb")]);

    expect(loaderState.instances).toHaveLength(1);
  });

  it("does not touch the loader until a file is requested", async () => {
    await freshLoader();

    expect(loaderState.instances).toHaveLength(0);
  });
});

describe("loadVehicleAssets", () => {
  it("resolves every file in order and requests them in parallel", async () => {
    loaderState.loadAsync.mockImplementation(async (url: string) => gltf(url));
    const { loadVehicleAssets } = await freshLoader();

    const files = await loadVehicleAssets(["/models/sedan-corolla.glb", "/models/engine-bay.glb", "/models/wheel-brake.glb"]);

    expect(files.map((file) => file.scene.name)).toEqual(["/models/sedan-corolla.glb", "/models/engine-bay.glb", "/models/wheel-brake.glb"]);
    expect(loaderState.loadAsync).toHaveBeenCalledTimes(3);
  });

  it("ASSET-16 rejects when any file fails", async () => {
    loaderState.loadAsync.mockImplementation(async (url: string) => {
      if (url.endsWith("engine-bay.glb")) throw new Error("aborted");
      return gltf(url);
    });
    const { loadVehicleAssets } = await freshLoader();

    await expect(loadVehicleAssets(["/models/sedan-corolla.glb", "/models/engine-bay.glb"])).rejects.toThrow("aborted");
  });
});
