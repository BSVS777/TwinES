import { useEffect, useState } from "react";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadVehicleAssets } from "./load-vehicle-assets";

/**
 * Loading is a state, not an exception: a failed download becomes `error`, so it never reaches an
 * error boundary and React never logs it. `gltfs` is keyed by URL, and it only exists once every
 * file arrived, so a partial model cannot be rendered.
 */
export type VehicleAssetsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; gltfs: Readonly<Record<string, GLTF>> };

const LOADING: VehicleAssetsState = { status: "loading" };
const SEPARATOR = "\n";

/**
 * Loads the shell and its assemblies in parallel as soon as the component mounts. The result is
 * remembered with the files it belongs to, so changing the files shows `loading` again instead of
 * the previous model, without setting state from an effect.
 */
export function useVehicleAssets(urls: readonly string[]): VehicleAssetsState {
  // A new array with the same URLs is not a new request.
  const key = urls.join(SEPARATOR);
  const [settled, setSettled] = useState<{ key: string; state: VehicleAssetsState } | null>(null);

  useEffect(() => {
    let current = true;
    const files = key === "" ? [] : key.split(SEPARATOR);
    loadVehicleAssets(files).then(
      (loaded) => {
        if (current) setSettled({ key, state: { status: "ready", gltfs: Object.fromEntries(files.map((url, index) => [url, loaded[index]])) } });
      },
      () => {
        if (current) setSettled({ key, state: { status: "error" } });
      },
    );
    return () => {
      current = false;
    };
  }, [key]);

  return settled?.key === key ? settled.state : LOADING;
}
