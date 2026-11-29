"use client";

import { Fragment, useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import { Outlines } from "@react-three/drei";
import type { Object3D } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { SCENE_LOOK, SCENE_TOKENS, type ResolvedTheme } from "@/components/brand/theme/scene-tokens";
import type { PartId } from "@/domain/part-health/catalog";
import type { SceneLayout } from "../assets/scene-layout";
import type { ShellAsset, VehicleAssetManifest } from "../assets/types";
import { shellIsInteractive, stepOpacity } from "../drill-down/fade";
import { activeSystemId, shellOpacityTarget, type FocusState } from "../drill-down/focus-machine";
import type { PartRow } from "../part-rows";
import { applyShellOpacity, captureShellFade, setShellRaycast } from "./shell-fade";
import { interactivePartIds, partIdOfObject, partMesh, tintParts } from "./part-interaction";
import { buildVehicleObjects } from "./vehicle-objects";

/** The outline of the selected part, in pixels. */
const OUTLINE_THICKNESS = 3;

interface ClickEvent {
  object?: Object3D;
  stopPropagation: () => void;
}

interface GlbVehicleProps {
  manifest: VehicleAssetManifest;
  shell: ShellAsset;
  /** Every file the shell needs, keyed by URL, once all of them are loaded. */
  gltfs: Readonly<Record<string, GLTF>>;
  /** Which parts are loose and which belong to a system. */
  layout: SceneLayout;
  focus: FocusState;
  parts: readonly PartRow[];
  selectedPartId: PartId | null;
  theme: ResolvedTheme;
  /** The fade completes in one step. */
  reducedMotion: boolean;
  onSelect: (partId: PartId) => void;
}

/** The shell takes the click so a part behind it is not reached; only in the overview, where nothing else is interactive. */
const stopClick = (event: { stopPropagation: () => void }) => event.stopPropagation();

/**
 * The vehicle from the committed models: the shell, and each assembly at every placement the shell
 * declares. The files are cached and shared, so this mount draws clones and never edits the cache.
 * It fades the shell out while a system is open and back in when it closes, hands the clicks to the
 * parts the user can act on (never to the faded shell), glows those parts in their status color and
 * outlines the selected one.
 */
export function GlbVehicle({ manifest, shell, gltfs, layout, focus, parts, selectedPartId, theme, reducedMotion, onSelect }: GlbVehicleProps) {
  // Once per mount: the clones carry any later change to their materials.
  const objects = useMemo(() => buildVehicleObjects(manifest, shell, gltfs), [manifest, shell, gltfs]);
  const fade = useMemo(() => captureShellFade(objects.shell), [objects]);
  const opacity = useRef(1);

  const activeId = activeSystemId(focus);
  const interactive = useMemo(() => interactivePartIds(layout, activeId), [layout, activeId]);
  const shellInteractive = shellIsInteractive(focus);
  const target = shellOpacityTarget(focus, SCENE_LOOK[theme].ghostOpacity);

  useFrame((_, delta) => {
    const next = stepOpacity(opacity.current, target, delta, reducedMotion);
    if (next === opacity.current) return;
    opacity.current = next;
    applyShellOpacity(fade, next);
  });

  // The faded shell must not intercept the pointer: its meshes stop being hit while a system is open.
  useEffect(() => {
    setShellRaycast(objects.shell, shellInteractive);
  }, [objects, shellInteractive]);

  useEffect(() => {
    const statusOf = (partId: PartId) => parts.find((part) => part.partId === partId)?.status;
    for (const { assemblyId, object } of objects.assemblies) {
      const assembly = manifest.assemblies.find((candidate) => candidate.id === assemblyId);
      if (assembly) tintParts(object, assembly, statusOf, interactive);
    }
  }, [objects, manifest, parts, interactive]);

  const outline = selectedPartId !== null && interactive.has(selectedPartId) ? selectedPartId : null;

  return (
    <group name="glb-vehicle">
      <primitive object={objects.shell} onClick={shellInteractive ? stopClick : undefined} onPointerDown={shellInteractive ? stopClick : undefined} />
      {objects.assemblies.map(({ assemblyId, index, object }) => {
        const assembly = manifest.assemblies.find((candidate) => candidate.id === assemblyId);
        const reachable = assembly !== undefined && (Object.keys(assembly.parts) as PartId[]).some((partId) => interactive.has(partId));
        const onClick = (event: ClickEvent) => {
          const partId = assembly ? partIdOfObject(assembly, event.object) : null;
          if (partId === null || !interactive.has(partId)) return;
          event.stopPropagation();
          onSelect(partId);
        };
        const outlined = assembly && outline ? partMesh(object, assembly, outline) : null;
        return (
          <Fragment key={`${assemblyId}-${index}`}>
            <primitive object={object} onClick={reachable ? onClick : undefined} />
            {outlined && createPortal(<Outlines color={SCENE_TOKENS[theme].outline} thickness={OUTLINE_THICKNESS} />, outlined)}
          </Fragment>
        );
      })}
    </group>
  );
}
