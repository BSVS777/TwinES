"use client";

import { useCallback, useMemo, useReducer, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useResolvedTheme } from "@/components/brand/theme/useResolvedTheme";
import type { PartId } from "@/domain/part-health/catalog";
import { MANIFEST } from "./assets/manifest";
import { resolveShell } from "./assets/resolve-shell";
import { buildSceneLayout, type SceneLayout } from "./assets/scene-layout";
import type { ShellAsset, SystemId, VehicleAssetManifest } from "./assets/types";
import { BackControl } from "./drill-down/BackControl";
import { IDLE, activeSystemId, autoRotateEnabled, focusReducer, showsSystemHotspots } from "./drill-down/focus-machine";
import { focusAnnouncement, systemAttention, systemContainingPart } from "./drill-down/system-status";
import { useEscapeToExit } from "./drill-down/useEscapeToExit";
import { getBodyModel } from "./models";
import type { PartRow } from "./part-rows";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import type { VehicleVisualProps } from "./vehicle-visual";
import { VehicleScene } from "./VehicleScene";
import { CameraRig } from "./three/CameraRig";
import { VERTICAL_FOV, overviewDistance, overviewPosition } from "./three/overview-framing";
import { GlbVehicle } from "./three/GlbVehicle";
import { Hotspots, SystemHotspots, type HotspotSpec, type SystemHotspotSpec } from "./three/Hotspots";
import { ModelErrorBoundary } from "./three/ModelErrorBoundary";
import { SceneLighting } from "./three/SceneLighting";
import { measureShellBox } from "./three/shell-box";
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

/**
 * The parts that have a hotspot of their own right now: in the overview (and while leaving) only the
 * parts that belong to no system, and while a system is open only that system's parts.
 */
function partSpecs(layout: SceneLayout, activeId: SystemId | null): HotspotSpec[] {
  return (Object.entries(layout.parts) as [PartId, NonNullable<SceneLayout["parts"][PartId]>][]).flatMap(([partId, part]) =>
    (activeId === null ? part.systemId === null : part.systemId === activeId) ? [{ partId, position: part.position }] : [],
  );
}

/** One hotspot per system, with the worst status inside it and, when the selection is inside it, that part's name. */
function systemSpecs(layout: SceneLayout, parts: readonly PartRow[], selectedPartId: PartId | null): SystemHotspotSpec[] {
  const holder = systemContainingPart(layout.systems, selectedPartId);
  const selectedName = parts.find((part) => part.partId === selectedPartId)?.name ?? null;
  return layout.systems.map((system) => ({
    id: system.id,
    label: system.label,
    position: system.anchor,
    attention: systemAttention(system.partIds, parts),
    selectedPartName: holder === system.id ? selectedName : null,
  }));
}

/**
 * The rotating 3D model of the vehicle. It resolves the shell for the vehicle's make, model and body
 * type, loads the shell and its assemblies, and draws them with a button over each part. When there is
 * no shell, or any file fails to load or to render, it draws the primitive model for the body type
 * instead, with the same buttons. On a shell it shows one button per system (engine bay, wheels and
 * brakes); entering one fades the shell, flies the camera to the system and offers its parts, and
 * Escape or the back control returns to the overview. The camera turns slowly in the overview until a
 * part is selected, and never when the system prefers reduced motion.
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

  // The drill-down belongs to one loaded model: it starts over (the overview) when the model changes or falls back.
  const [focus, dispatch] = useReducer(focusReducer, IDLE);
  const modelId = glb?.shell.id ?? null;
  const [focusModelId, setFocusModelId] = useState(modelId);
  // What a screen reader hears about the drill-down; it keeps its last message until the next system opens.
  const [announcement, setAnnouncement] = useState("");
  const announced = focusAnnouncement(focus, glb?.layout.systems.find((system) => focus.phase !== "idle" && system.id === focus.systemId) ?? null);
  if (focusModelId !== modelId) {
    setFocusModelId(modelId);
    setAnnouncement("");
    dispatch({ type: "reset" });
  } else if (announced !== null && announced !== announcement) {
    setAnnouncement(announced);
  }
  const activeId = activeSystemId(focus);
  const close = useCallback(() => dispatch({ type: "close" }), []);
  const open = useCallback((systemId: SystemId) => dispatch({ type: "open", systemId }), []);
  const arrive = useCallback(
    (phase: "focusing" | "exiting", systemId: SystemId) => dispatch({ type: "transition-end", phase, systemId }),
    [],
  );
  useEscapeToExit(activeId !== null, close);
  const autoRotate = autoRotateEnabled({ state: focus, selectedPartId, reducedMotion });
  const focusBox = glb?.layout.systems.find((system) => system.id === activeId)?.focusBox ?? null;
  // The overview keeps this whole box in the stage; the camera uses its default box until the shell is loaded and measured.
  // Measuring is a few box transforms per mesh (the geometry boxes are cached), so it is not memoized.
  const frameBox = glb ? measureShellBox(glb.gltfs[glb.shell.file]?.scene) : null;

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
      data-focus-phase={focus.phase}
      aria-busy={loading}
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
                  <GlbVehicle
                    manifest={manifest}
                    shell={glb.shell}
                    gltfs={glb.gltfs}
                    layout={glb.layout}
                    focus={focus}
                    parts={parts}
                    selectedPartId={selectedPartId}
                    theme={theme}
                    reducedMotion={reducedMotion}
                    onSelect={onSelect}
                  />
                  {showsSystemHotspots(focus) && (
                    <SystemHotspots
                      systems={systemSpecs(glb.layout, parts, selectedPartId)}
                      activeSystemId={activeId}
                      focusSystemId={focus.phase === "exiting" ? focus.systemId : null}
                      onOpen={open}
                      portal={portal}
                    />
                  )}
                  <Hotspots specs={partSpecs(glb.layout, activeId)} parts={parts} selectedPartId={selectedPartId} onSelect={onSelect} portal={portal} filled />
                </ModelErrorBoundary>
              )}
            </>
          )}
          <CameraRig autoRotate={autoRotate} focus={focus} focusBox={focusBox} frameBox={frameBox} reducedMotion={reducedMotion} onTransitionEnd={arrive} />
        </Canvas>
      )}
      {activeId !== null && <BackControl onClick={close} />}
      <p className={styles.visuallyHidden} aria-live="polite">
        {announcement}
      </p>
      {loading && (
        <p className={styles.loadingOverlay} role="status">
          Loading 3D model...
        </p>
      )}
    </div>
  );
}
