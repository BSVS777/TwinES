"use client";

import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { SCENE_LOOK, SCENE_TOKENS, type ResolvedTheme } from "@/components/brand/theme/scene-tokens";

interface SceneLightingProps {
  /** Which token set colors the ground and the shadow. */
  theme: ResolvedTheme;
  /** True once the model is in the scene, so the single-frame contact shadow is drawn with it. */
  ready: boolean;
}

/** Just below the ground plane of the shadow, so the two never fight for the same depth. */
const GROUND_Y = -0.004;

/**
 * Light, ground and shadow for the GLB vehicle. The reflections come from a small environment built
 * from a few light panels in the scene itself: drei's `preset` and `files` props download an image
 * from a CDN, so they are never used and the viewer makes no request for lighting. One directional
 * key light gives the shape its shading, and the contact shadow is baked once, so it costs nothing per frame.
 */
export function SceneLighting({ theme, ready }: SceneLightingProps) {
  const colors = SCENE_TOKENS[theme];
  const look = SCENE_LOOK[theme];
  return (
    <>
      <Environment resolution={256} environmentIntensity={look.environmentIntensity}>
        <Lightformer form="rect" intensity={2.4} position={[0, 5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 6, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-5, 1.5, 2]} rotation={[0, Math.PI / 2, 0]} scale={[6, 2.5, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[5, 1.5, -2]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 2.5, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[0, 1.5, -6]} scale={[10, 2.5, 1]} />
      </Environment>
      <directionalLight position={[5, 8, 4]} intensity={look.keyLightIntensity} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND_Y, 0]}>
        <circleGeometry args={[4.5, 48]} />
        <meshStandardMaterial color={colors.ground} />
      </mesh>
      <ContactShadows key={String(ready)} frames={1} position={[0, 0, 0]} opacity={0.55} scale={9} blur={2.4} far={1.6} resolution={512} color={colors.shadow} />
    </>
  );
}
