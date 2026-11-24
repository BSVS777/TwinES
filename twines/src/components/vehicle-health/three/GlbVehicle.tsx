"use client";

import { useMemo } from "react";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ShellAsset, VehicleAssetManifest } from "../assets/types";
import { buildVehicleObjects } from "./vehicle-objects";

interface GlbVehicleProps {
  manifest: VehicleAssetManifest;
  shell: ShellAsset;
  /** Every file the shell needs, keyed by URL, once all of them are loaded. */
  gltfs: Readonly<Record<string, GLTF>>;
}

/**
 * The vehicle from the committed models, drawn statically: the shell, and each assembly at every
 * placement the shell declares. The files are cached and shared, so this mount draws clones and never
 * edits the cache. Selection, the fade and the highlight are added on top of these objects later.
 */
export function GlbVehicle({ manifest, shell, gltfs }: GlbVehicleProps) {
  // Once per mount: the clones carry any later change to their materials.
  const objects = useMemo(() => buildVehicleObjects(manifest, shell, gltfs), [manifest, shell, gltfs]);

  return (
    <group name="glb-vehicle">
      <primitive object={objects.shell} />
      {objects.assemblies.map(({ assemblyId, index, object }) => (
        <primitive key={`${assemblyId}-${index}`} object={object} />
      ))}
    </group>
  );
}
