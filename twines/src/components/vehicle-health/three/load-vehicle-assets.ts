import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

// One promise per URL for the whole page session: the files are shared between mounts, so going to
// another vehicle and back never downloads them again. A failed request is removed so a later mount
// can retry it.
const cache = new Map<string, Promise<GLTF>>();

let loader: GLTFLoader | undefined;

/**
 * The shared loader. The meshopt decoder ships inside `three` with its WebAssembly embedded as text,
 * so it is bundled with the viewer and makes no request. Draco is deliberately never configured:
 * its decoder path would point to a third-party host, and the asset contract rejects Draco files.
 */
function getLoader(): GLTFLoader {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}

/** Loads one GLB from the application's own origin, or returns the promise already in flight or settled. */
export function loadVehicleAsset(url: string): Promise<GLTF> {
  const cached = cache.get(url);
  if (cached) return cached;

  const request = getLoader().loadAsync(url);
  cache.set(url, request);
  request.catch(() => {
    // Only drop the entry if it is still this request, in case a retry has already replaced it.
    if (cache.get(url) === request) cache.delete(url);
  });
  return request;
}

/** Loads every file in parallel; resolves in the order given and rejects when any one fails. */
export function loadVehicleAssets(urls: readonly string[]): Promise<GLTF[]> {
  return Promise.all(urls.map(loadVehicleAsset));
}
