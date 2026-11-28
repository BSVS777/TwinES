import type { Material, Mesh, MeshStandardMaterial, Object3D } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { AssemblyAsset, AssemblyId, ShellAsset, VehicleAssetManifest } from "../assets/types";
import { BASE_EMISSIVE, partMesh, type BaseEmissive } from "./part-interaction";

/** One placed copy of an assembly: one engine bay, or one of the four wheels. */
export interface AssemblyInstance {
  assemblyId: AssemblyId;
  /** Index of the placement in the shell's list for this assembly. */
  index: number;
  object: Object3D;
}

export interface VehicleObjects {
  shell: Object3D;
  assemblies: readonly AssemblyInstance[];
}

/**
 * Copies a cached scene so the copy can change freely. The geometry stays shared with the cache (it
 * is never edited), but every material is cloned once, and meshes that shared a material still share
 * its clone. The fade and the highlight edit materials, and the cache outlives this mount.
 */
function cloneScene(source: Object3D): Object3D {
  const copy = source.clone(true);
  const clones = new Map<Material, Material>();
  const cloneOf = (material: Material): Material => {
    let clone = clones.get(material);
    if (!clone) {
      clone = material.clone();
      clones.set(material, clone);
    }
    return clone;
  };
  copy.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneOf) : cloneOf(mesh.material);
  });
  return copy;
}

/**
 * Gives every part mesh of an instance a material of its own and remembers its starting glow, so that
 * tinting one part never colors another that shared the material in the file.
 */
export function isolatePartMaterials(instance: Object3D, assembly: AssemblyAsset): void {
  for (const partId of Object.keys(assembly.parts) as (keyof AssemblyAsset["parts"])[]) {
    const mesh = partMesh(instance, assembly, partId);
    if (!mesh || Array.isArray(mesh.material)) continue;
    const material = mesh.material.clone() as MeshStandardMaterial;
    mesh.material = material;
    if (material.emissive) mesh.userData[BASE_EMISSIVE] = { color: material.emissive.clone(), intensity: material.emissiveIntensity } satisfies BaseEmissive;
  }
}

function fileOf(gltfs: Readonly<Record<string, GLTF>>, url: string): GLTF {
  const gltf = gltfs[url];
  if (!gltf) throw new Error(`the loaded files hold no ${url}`);
  return gltf;
}

/**
 * Builds the three.js objects of one vehicle from the cached files: a clone of the shell, and one
 * clone of each GLB assembly per placement transform the shell declares, with each part mesh on a
 * material of its own. Nothing in the cache is changed. Assemblies built in code have no file to clone and are skipped here.
 */
export function buildVehicleObjects(manifest: VehicleAssetManifest, shell: ShellAsset, gltfs: Readonly<Record<string, GLTF>>): VehicleObjects {
  const assemblies: AssemblyInstance[] = [];
  for (const assembly of manifest.assemblies) {
    if (assembly.source.kind !== "glb") continue;
    const placements = shell.placements[assembly.id];
    if (!placements) throw new Error(`shell ${shell.id} has no placement for assembly ${assembly.id}`);
    const source = fileOf(gltfs, assembly.source.file).scene;
    placements.forEach(({ position, rotation, scale }, index) => {
      const object = cloneScene(source);
      isolatePartMaterials(object, assembly);
      object.position.set(...position);
      object.rotation.set(...rotation, "XYZ");
      object.scale.set(...scale);
      assemblies.push({ assemblyId: assembly.id, index, object });
    });
  }
  return { shell: cloneScene(fileOf(gltfs, shell.file).scene), assemblies };
}
