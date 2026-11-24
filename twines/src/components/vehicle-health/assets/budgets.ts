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
