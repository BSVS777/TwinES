/**
 * The limits every committed 3D asset must respect. The contract check (`scripts/assets/contract.ts`)
 * enforces them; they live next to the manifest so the app and the check share one definition.
 * Sizes are decimal bytes, so "2.5 MB" is 2,500,000.
 */

/** Triangles in one shell after export (index count divided by 3). */
export const TRIANGLE_BUDGET = 100_000;
/** Bytes of one committed shell GLB. */
export const SHELL_BYTE_BUDGET = 2_500_000;
/** Bytes of one committed assembly GLB. */
export const ASSEMBLY_BYTE_BUDGET = 1_000_000;

/**
 * The least distance between the anchors of two parts of one assembly, in meters of assembly space. A part
 * hotspot is a button about 22 px across with its ring, and the engine bay focus framing shows about 185 px per
 * meter (measured in a 1280 by 900 window), so one button is about 12 cm; 15 cm leaves a quarter of a button
 * of margin, so no button covers the center of another and every part can be clicked with the mouse. The
 * generator checks the same number.
 */
export const MIN_PART_ANCHOR_SEPARATION = 0.15;

/**
 * The glTF extensions a committed asset may use. Draco is deliberately absent: the loader never
 * configures a Draco decoder, so a Draco file could not be read without a remote decoder.
 */
export const ALLOWED_EXTENSIONS: readonly string[] = [
  "EXT_meshopt_compression",
  "KHR_mesh_quantization",
  "KHR_materials_emissive_strength",
  "KHR_texture_transform",
  "EXT_texture_webp",
];
