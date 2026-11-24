"use client";

import { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useResolvedTheme } from "@/components/brand/theme/useResolvedTheme";
import type { PartId } from "@/domain/part-health/catalog";
import { MANIFEST } from "./assets/manifest";
import { resolveShell } from "./assets/resolve-shell";
import { buildSceneLayout, type SceneLayout } from "./assets/scene-layout";
import type { ShellAsset, VehicleAssetManifest } from "./assets/types";
import { getBodyModel } from "./models";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import type { VehicleVisualProps } from "./vehicle-visual";
import { VehicleScene } from "./VehicleScene";
import { CameraRig } from "./three/CameraRig";
import { VERTICAL_FOV, overviewDistance, overviewPosition } from "./three/overview-framing";
import { GlbVehicle } from "./three/GlbVehicle";
import { Hotspots, type HotspotSpec } from "./three/Hotspots";
import { ModelErrorBoundary } from "./three/ModelErrorBoundary";
import { SceneLighting } from "./three/SceneLighting";
import { useVehicleAssets } from "./three/useVehicleAssets";
import styles from "./Vehicle3D.module.css";

const CAMERA = { position: overviewPosition(overviewDistance(1.6)), fov: VERTICAL_FOV };
const NO_URLS: readonly string[] = [];

interface Vehicle3DProps extends VehicleVisualProps {
  /** The asset manifest to resolve the shell from; the production one unless a test supplies its own. */
  manifest?: VehicleAssetManifest;
}

interface ResolvedScene {
  shell: ShellAsset;
  layout: SceneLayout;
}

/**
 * The shell for this vehicle and where everything sits on it, or null when there is none. A manifest
 * the layout cannot be built from counts as no shell: the primitive model is the safe answer.
 */
function resolveScene(manifest: VehicleAssetManifest, vehicle: Pick<VehicleVisualProps, "make" | "model" | "bodyType">): ResolvedScene | null {
  try {
    const shell = resolveShell(manifest, vehicle);
    return shell ? { shell, layout: buildSceneLayout(manifest, shell) } : null;
  } catch {
    return null;
  }
}

/** The parts that belong to no system: each has a hotspot directly on the shell. */
function looseParts(layout: SceneLayout): HotspotSpec[] {
  return (Object.entries(layout.parts) as [PartId, NonNullable<SceneLayout["parts"][PartId]>][]).flatMap(([partId, part]) =>
    part.systemId === null ? [{ partId, position: part.position }] : [],
  );
}

/**
 * The rotating 3D model of the vehicle. It resolves the shell for the vehicle's make, model and body
 * type, loads the shell and its assemblies, and draws them with a button over each part. When there is
 * no shell, or any file fails to load or to render, it draws the primitive model for the body type
 * instead, with the same buttons. The camera turns slowly until a part is selected, and never when
 * the system prefers reduced motion.
 */
export function Vehicle3D({ bodyType, make, model, parts, selectedPartId, onSelect, manifest = MANIFEST }: Vehicle3DProps) {
  const reducedMotion = usePrefersReducedMotion();
  const theme = useResolvedTheme();
  const resolved = useMemo(() => resolveScene(manifest, { make, model, bodyType }), [manifest, make, model, bodyType]);
  const assets = useVehicleAssets(resolved?.layout.assetUrls ?? NO_URLS);
  // A render failure inside the loaded model switches this shell to the primitive model for good.
  const [brokenShellId, setBrokenShellId] = useState<string | null>(null);

  const glb = resolved && assets.status === "ready" && brokenShellId !== resolved.shell.id ? { ...resolved, gltfs: assets.gltfs } : null;
  const loading = resolved !== null && assets.status === "loading";
  const source = glb ? "glb" : loading ? "loading" : "primitive";
  const autoRotate = selectedPartId === null && !reducedMotion;

  // The buttons are appended to this element for as long as the model lives. Without a fixed
  // target, drei re-targets each button once the canvas finishes connecting its events, and the
  // first button's content is lost in that hand-over. The canvas therefore waits for the element.
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const portal = useMemo(() => (stage ? { current: stage } : null), [stage]);

  const bodyModel = getBodyModel(bodyType);
  const primitive = portal && (
    <>
      <VehicleScene model={bodyModel} parts={parts} selectedPartId={selectedPartId} onSelect={onSelect} theme={theme} />
      <Hotspots
        specs={parts.map(({ partId }): HotspotSpec => ({ partId, position: bodyModel.hotspots[partId] }))}
        parts={parts}
        selectedPartId={selectedPartId}
        onSelect={onSelect}
        portal={portal}
        filled={false}
      />
    </>
  );

  return (
    <div
      ref={setStage}
      className={styles.stage}
      role="group"
      aria-label="Vehicle 3D model"
      data-model-source={source}
      data-shell={resolved?.shell.id ?? ""}
      data-model-ready={String(source !== "loading")}
    >
      {portal && (
        <Canvas camera={CAMERA} dpr={[1, 2]}>
          {source === "primitive" ? (
            primitive
          ) : (
            <>
              <SceneLighting theme={theme} ready={glb !== null} />
              {glb && (
                <ModelErrorBoundary fallback={primitive} onError={() => setBrokenShellId(glb.shell.id)}>
                  <GlbVehicle manifest={manifest} shell={glb.shell} gltfs={glb.gltfs} />
                  <Hotspots specs={looseParts(glb.layout)} parts={parts} selectedPartId={selectedPartId} onSelect={onSelect} portal={portal} filled />
                </ModelErrorBoundary>
              )}
            </>
          )}
          <CameraRig autoRotate={autoRotate} />
        </Canvas>
      )}
      {loading && (
        <p className={styles.loadingOverlay} role="status">
          Loading 3D model...
        </p>
      )}
    </div>
  );
}
