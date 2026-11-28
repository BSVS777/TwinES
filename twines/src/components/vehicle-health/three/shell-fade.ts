import type { Material, Mesh, Object3D } from "three";
import { materialModeFor } from "../drill-down/fade";

/** What one shell material looked like before any fade: the fade scales from these, and gives them back. */
interface FadeEntry {
  material: Material;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
}

export type ShellFade = readonly FadeEntry[];

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

/** Records every distinct material of the shell (a material shared by several meshes counts once) with its starting values. */
export function captureShellFade(shell: Object3D): ShellFade {
  const seen = new Set<Material>();
  const entries: FadeEntry[] = [];
  shell.traverse((node) => {
    if (!(node as Mesh).isMesh) return;
    for (const material of materialsOf(node as Mesh)) {
      if (seen.has(material)) continue;
      seen.add(material);
      entries.push({ material, opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite });
    }
  });
  return entries;
}

/**
 * Sets the shell to a share of its own opacity (the glass stays more transparent than the paint). Below
 * full opacity a material blends and stops writing depth, so the parts behind it show; at full opacity
 * it is back to what it was. A material is flagged for update only when its blend mode actually flips.
 */
export function applyShellOpacity(fade: ShellFade, opacity: number): void {
  const mode = materialModeFor(opacity);
  for (const entry of fade) {
    const { material } = entry;
    const transparent = entry.transparent || mode.transparent;
    material.opacity = entry.opacity * opacity;
    material.depthWrite = entry.depthWrite && mode.depthWrite;
    if (material.transparent !== transparent) {
      material.transparent = transparent;
      material.needsUpdate = true;
    }
  }
}

const NO_HIT = () => undefined;
const ORIGINAL_RAYCAST = "originalRaycast";

/**
 * While a system is open the shell must not take clicks meant for the parts behind it. Turning it off gives
 * every shell mesh a raycast that never hits (keeping the original), and turning it on restores the original.
 */
export function setShellRaycast(shell: Object3D, enabled: boolean): void {
  shell.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const original = mesh.userData[ORIGINAL_RAYCAST] as Mesh["raycast"] | undefined;
    if (!enabled && original === undefined) {
      mesh.userData[ORIGINAL_RAYCAST] = mesh.raycast;
      mesh.raycast = NO_HIT;
    } else if (enabled && original !== undefined) {
      mesh.raycast = original;
      delete mesh.userData[ORIGINAL_RAYCAST];
    }
  });
}
