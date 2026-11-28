# S0 findings: parametric generator spike (`visual-polish-3d-brand`)

Date: 2026-11-23 | Branch: `feat/vpb-04-assemblies-findings` | Blender 5.2.3 LTS (CLI, `--background --factory-startup`) | Generator `1.0.0` | `three@0.187.0`, `@gltf-transform/{core,extensions,functions}@4.5.1`, `meshoptimizer@1.3.0` (scratch only, nothing committed).

Status of the decision: this document holds measurements and a PROPOSAL. The go / partial-go / no-go decision is the user's (task 4.6).

## How the numbers were produced

1. Raw export from the committed generator, from `twines/`:
   `"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python tools/blender/generate.py -- --target all --out tools/blender/out --screenshots tools/blender/out/screenshots`
   Every target printed `contract OK` (the shell guard `assert_contract` and the new assembly guard `assert_assembly_contract`).
2. Optimization in a scratch directory outside the repository, with the exact pipeline of design Decision 10: `dedup()`, `prune({ keepLeaves: true })`, `weld()`, `meshopt({ level: "medium" })`.
3. Runtime check in Node, not in a browser R3F harness: the optimized GLBs were loaded with `GLTFLoader` and `MeshoptDecoder` taken from the repository's own `three@0.187.0` (`examples/jsm/loaders/GLTFLoader.js` and `examples/jsm/libs/meshopt_decoder.module.js`, the decoder that embeds its WASM, so it needs no network). This exercises the same parser, extension handling and decoder that `useGLTF` or the planned `useVehicleAssets` use; it does not exercise WebGL rendering, materials on screen or the R3F tree. The browser view is covered from PR 10 and PR 11 on.

## Measured results

| Asset | Raw bytes | Optimized bytes | Triangles (raw = optimized) | Extensions | Textures | Budget |
|-------|-----------|-----------------|-----------------------------|------------|----------|--------|
| `sedan-corolla` (shell) | 93,044 | 36,152 | 4,514 | `EXT_meshopt_compression`, `KHR_mesh_quantization` | 0 | at most 100,000 triangles and 2.5 MB: met (4.5% of the triangles, 1.4% of the size) |
| `engine-bay` (assembly) | 131,568 | 44,448 | 2,456 | same | 0 | at most 1 MB: met (4.2%) |
| `wheel-brake` (assembly) | 118,040 | 48,432 | 5,776 | same | 0 | at most 1 MB: met (4.6%) |

Both extensions are on the contract allow-list of Decision 12. Four wheel instances add 4 x 5,776 = 23,104 triangles at runtime (one shared geometry).

### Node names (exact, after optimization)

- `sedan-corolla.glb`: `shell` (root) with children `shell-body`, `shell-cabin`, `shell-glass`, `shell-lights`, `shell-trim` (one primitive each; materials `paint`, `paint`, `glass`, `lens`, `trim-dark`); empties at the scene root `anchor-engine-bay-0`, `anchor-wheel-brake-0`, `anchor-wheel-brake-1`, `anchor-wheel-brake-2`, `anchor-wheel-brake-3`.
- `engine-bay.glb`: `asm-engine-bay` (root) with the six parts `part-engine-oil`, `part-oil-filter`, `part-air-filter`, `part-spark-plugs`, `part-coolant`, `part-battery` and the details `detail-block`, `detail-hoses`, `detail-bracket`. Every part is one mesh, one primitive, one material.
- `wheel-brake.glb`: `asm-wheel-brake` (root) with the parts `part-tires`, `part-brake-pads` and the details `detail-rim`, `detail-disc`, `detail-caliper`. Every part is one mesh, one primitive, one material.
- No name is duplicated, none carries a `.001` style suffix, none contains a manufacturer or model name (checked for object, mesh and material names by the in-Blender guard before export, and again for node and material names on the optimized files in Node). Materials are role names: `paint`, `glass`, `lens`, `trim-dark`, `metal-cast`, `rubber`, `plastic-black`, `plastic-gray`, `fluid-blue`, `fluid-cyan`.

### Shell anchors (glTF axes, Y up, front at +X; read back from the optimized GLB, equal to the preset placements)

| Anchor | Position | Rotation (quaternion) |
|--------|----------|-----------------------|
| `anchor-engine-bay-0` | [1.0, 0.55, 0.0] | [0, 0, 0, 1] |
| `anchor-wheel-brake-0` (front, +Z side) | [1.385, 0.32, 0.765] | [0, 0, 0, 1] |
| `anchor-wheel-brake-1` (front, -Z side) | [1.385, 0.32, -0.765] | [0, 1, 0, 0] (180 degrees about Y) |
| `anchor-wheel-brake-2` (rear, +Z side) | [-1.315, 0.32, 0.765] | [0, 0, 0, 1] |
| `anchor-wheel-brake-3` (rear, -Z side) | [-1.315, 0.32, -0.765] | [0, 1, 0, 0] |

Shell bounds: min [-2.325, 0.15, -0.89], max [2.325, 1.435, 0.89] (4.65 x 1.285 x 1.78 m). Placed on the shell, the engine bay occupies x 0.55 to 1.49, y 0.32 to 0.80, z -0.52 to 0.52, inside the hood volume and clear of the wheels (wheel inner edge at |z| 0.66, bay at most 0.52); the wheel outer face reaches |z| 0.868, 2 cm inside the body half width of 0.89.

### Assembly-local bounds and part anchors (glTF axes; these feed PR 7's manifest)

Assembly origin = the node `asm-*`, identity transform. `top` is the hotspot suggestion: the center of the part's bounding box lifted to its top face.

`engine-bay` bounds: min [-0.45, -0.23, -0.522], max [0.49, 0.25, 0.522].

| Part | min | max | center | top |
|------|-----|-----|--------|-----|
| `part-engine-oil` | [-0.039, 0.09, -0.218] | [0.155, 0.217, -0.096] | [0.058, 0.153, -0.157] | [0.058, 0.217, -0.157] |
| `part-oil-filter` | [0.024, -0.136, 0.219] | [0.136, -0.024, 0.351] | [0.08, -0.08, 0.285] | [0.08, -0.024, 0.285] |
| `part-air-filter` | [0.06, -0.02, -0.517] | [0.49, 0.12, -0.275] | [0.275, 0.05, -0.396] | [0.275, 0.12, -0.396] |
| `part-spark-plugs` | [-0.17, 0.12, -0.02] | [0.17, 0.25, 0.02] | [0.0, 0.185, 0.0] | [0.0, 0.25, 0.0] |
| `part-coolant` | [-0.24, -0.06, 0.352] | [-0.1, 0.155, 0.484] | [-0.17, 0.047, 0.418] | [-0.17, 0.155, 0.418] |
| `part-battery` | [-0.42, -0.195, -0.49] | [-0.18, 0.045, -0.302] | [-0.3, -0.075, -0.396] | [-0.3, 0.045, -0.396] |

`wheel-brake` bounds: min [-0.32, -0.32, -0.103], max [0.32, 0.32, 0.103]. Outer side faces +Z, so the placement at `z > 0` with no rotation and the mirrored placement (180 degrees about Y) at `z < 0` both show the outer face outward.

| Part | min | max | center | top |
|------|-----|-----|--------|-----|
| `part-tires` | [-0.32, -0.32, -0.103] | [0.32, 0.32, 0.103] | [0, 0, 0] | [0, 0.32, 0] |
| `part-brake-pads` | [0.009, 0.04, -0.072] | [0.111, 0.132, -0.028] | [0.06, 0.086, -0.05] | [0.06, 0.132, -0.05] |

Notes for PR 7: the brake pads sit inboard (local `z < 0`) behind the rim, so the `wheels` focus box should include the whole wheel (bounds above) and the pad hotspot is best placed at its `top` value or nudged outward; the engine bay's six parts are spread over about 0.9 x 1.0 m, so their hotspots do not overlap. (Correction, task 16.10, 2026-11-28: the first measurement of `part-engine-oil` spanned the whole block, so its hotspot sat 4 cm from the spark plugs' and the mouse could not reach it; the filler cap and the dipstick moved to the +Z side of the bay in the generator and the row above is the re-measurement. Every two part anchors are now at least 17 cm apart (the closest pair is the oil cap and the spark plugs, 0.171 m), and the contract requires at least 15 cm.)

## Screenshots (local, git-ignored; regenerate with the command above)

All under `C:/Users/uyv31/Downloads/Proyecto PS/twines/tools/blender/out/screenshots/` (Workbench engine, material colors, studio light, 1280 x 800). They also cover the Phase 1 task 1.7 screenshots (front three-quarter, side, top, rear of the Corolla shell); the Phase 1 evidence block is unchanged.

- Corolla shell: `sedan-corolla-front-three-quarter.png`, `sedan-corolla-side.png`, `sedan-corolla-top.png`, `sedan-corolla-rear.png`
- Engine bay (six parts distinguishable): `engine-bay-three-quarter.png`, `engine-bay-top.png`, `engine-bay-front.png`
- Wheel with brake: `wheel-brake-outer.png`, `wheel-brake-inner.png`, `wheel-brake-inner-close.png`

## Result per S0 criterion

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Look | NEEDS THE USER'S VERDICT. My reading: not yet stylized-premium | The shell is recognizably a compact sedan with Corolla-like proportions, has clean PBR roles and no logos, badges or text. It still reads toy-like: the glass is flat boxes, the body has small crease artifacts at the base of the C-pillar and the rear window shoulders (visible in `sedan-corolla-rear.png`), the wheel arches show a flat body disc until the wheel assembly fills them, and surfaces have no character lines. The assemblies are schematic (boxes and cylinders) but every part is legible and separable |
| Shell budget | MET | 4,514 triangles, 36,152 bytes after meshopt (limits 100,000 and 2.5 MB) |
| Assemblies | MET | engine bay 44,448 bytes with exactly the 6 part nodes mapped 1:1 to the six engine-bay `PartId`s; wheel-brake 48,432 bytes with `part-tires` and `part-brake-pads`; every part is a single mesh with a single primitive and material, so it can be highlighted and selected alone (checked on the loaded `three` scene: each part is one `Mesh`) |
| Node contract | MET on the generator side and in Node, pending the committed checker | In-Blender guards passed for all three targets; the optimized files were re-checked in Node (exact names, uniqueness, no suffix, parts are single meshes, anchors equal the preset). The committed checker (ASSET-19..23 in `npm test`) arrives in PR 8 |
| Runtime | MET at the loader level | All three optimized GLBs load with `GLTFLoader` and the repository's `MeshoptDecoder` (three r187) in Node; `npm test` 67 files / 950 tests pass, `npx vitest run --coverage` thresholds hold, `npx tsc --noEmit` and `npm run lint` clean. A browser R3F render was not run (see above) |

## Proposal (the decision stays with the user)

| Asset class | Proposal | Why |
|-------------|----------|-----|
| System assemblies (engine bay, wheel and brake) | GO with the procedural pipeline | Budget, node contract and runtime criteria are met with a wide margin (under 5% of the size budget), the parts are separable and legible, and the pipeline is reproducible from the committed generator. The look is schematic; it can be polished inside the planned generator work without changing names or budgets |
| Vehicle shells | PARTIAL-GO, conditional on the visual verdict | Everything measurable passes (36 KB, 4.5k triangles, contract, load). Only the Look criterion is open. Recommendation: accept the parametric path and spend a bounded refinement pass on the visible defects (C-pillar and rear-window shoulders, glass shape, nose, character line, arch interior) during the 11-24 generator work; switch to the Kenney Car Kit fallback only if the user rejects the look after seeing the screenshots. A Kenney switch needs the download authorization of task 4.8 and adds the `kenney.py` path |

## User decision (sign-off 4.6, 2026-11-23)

| Item | Decision |
|------|----------|
| Vehicle shells | PARTIAL-GO: keep the parametric generator and run a bounded look-refinement pass (C-pillar and rear-window shoulders, glass shape, nose, character line, arch interior) before the final Corolla export of PR 9. No Kenney fallback (task 4.8 skipped) |
| System assemblies | GO with the procedural pipeline (no code-built fallback, no spec amendment for ASSET-19 and ASSET-20) |
| Font | Manrope approved |
| Logo | Concept approved: two mirrored rounded halves around a wheel or gauge arc; final mark reviewed in PR 6 |
| Font download | Authorized once, from the `@fontsource-variable/manrope` npm package (task 6.1) |

## What the user must decide for task 4.6

1. Look of the Corolla shell: go, or refine (parametric), or switch to the Kenney fallback (screenshots above).
2. Assemblies: go with the procedural pipeline, or fall back to code-built assemblies (that path needs a spec amendment for ASSET-19 and ASSET-20 before PR 7).
3. Approve Manrope as the app font (PR 6).
4. Approve the logo concept: two mirrored rounded halves around a wheel or gauge arc (PR 6).
5. Authorize the single download of the Manrope Variable latin woff2 plus `OFL.txt`, and choose the source: the `@fontsource-variable/manrope` npm package or the Google Fonts GitHub repository (task 6.1).

## Deviations recorded while building the assemblies

- `assert_assembly_contract(collection, assembly)` is a separate function next to `assert_contract` (same module, shared error formatting) instead of one function with a mode switch; it holds the same rules the task asked for.
- Materials gained three roles beyond the seven in Decision 9 (`plastic-gray`, `fluid-blue`, `fluid-cyan`) so the six engine-bay parts read apart in a screenshot. None is red, yellow or green, because those hues carry the maintenance status in the app.
- A preview module (`twines_gen/preview.py`, `--screenshots`) was added so the sign-off screenshots are reproducible from the CLI without the Blender MCP; the camera and light live in a separate `twines-gen-preview` collection, so the exported collection stays free of cameras and lights.
- `shell.py` lost its private `_make` and `_soften`; they are now `scene.mesh_object` and `scene.soften`, shared with `assemblies.py`. The shell output is unchanged (93,044 bytes, 4,514 triangles, the same node list as Phase 1).
- The Blender MCP was not used; every Blender run is a CLI run, so the MCP-versus-CLI node-list comparison of task 1.8 is still not applicable.

## Refinement pass (4.10)

Date: 2026-11-23 | Branch: `feat/vpb-09-optimizer-first-glbs` | Blender 5.2.3 LTS CLI | Generator `1.0.0` | Decision: PARTIAL-GO, parametric refinement (see User decision).

Screenshots, git-ignored, regenerate with `--screenshots`: before in `twines/tools/blender/out/screenshots/sedan-corolla-{front-three-quarter,side,top,rear}.png`, after in `twines/tools/blender/out/screenshots/v2/sedan-corolla-{front-three-quarter,side,top,rear}.png` (absolute: `C:/Users/uyv31/Downloads/Proyecto PS/twines/tools/blender/out/screenshots/v2/`).

| Item | Before (S0) | After (4.10) |
|------|-------------|--------------|
| Raw triangles | 4,514 | 11,532 (budget 100,000) |
| Raw bytes | 93,044 | 225,408 |
| Optimized bytes (meshopt, Decision 10) | 36,152 | 74,840 (budget 2.5 MB) |
| Nodes | `shell` with `shell-body`, `shell-cabin`, `shell-glass`, `shell-lights`, `shell-trim` plus 5 anchors | identical names and anchors |
| Materials | `paint`, `glass`, `lens`, `trim-dark` | identical |
| Look guards (`twines_gen/looks.py`) | 5 of 5 violated (RED, below) | 0 violated |

What changed, per defect listed by the S0 verdict:

- C-pillar and rear-window shoulders: the body and cabin lofts are one exact boolean union (the cabin ends 4 cm below the hood and the deck, so it emerges cleanly), then split back into `shell-body` and `shell-cabin` by material index. The jagged intersection of two overlapping meshes is gone; the beltline is one clean crease.
- Glass: windshield, rear window and four side windows are grids cast onto the baked surface (daylight openings follow the A and C pillar lines, B pillar between the two side panes). The same grids are subtracted from the paint as 3.5 cm pockets and the glass sits 1.4 cm inside, so every pane is a recessed, curved panel with a paint frame.
- Nose: the first and last 20 cm of the car round off in profile (quarter-ellipse height factor, never below 25%), the hood falls to a defined leading edge, grille, air intake and headlamps are decals cast onto the fascia (they follow the curve); the tail gets the same rounding, lamps and a bumper insert.
- Character line: the body ring has extra flank points (belly, crease, small tuck) and a crowned top, so the flank carries a soft shoulder line and the hood and deck catch a highlight.
- Arch interior: the arches are cut 6 cm behind the tire instead of 27 cm, the arch centre sits 1.2 cm above the axle, and the faces inside the wells move to `shell-trim` (dark), so the wells are dark wells, not a flat paint disc. Sill decals run between the wheels.

Look guards (RED first, then GREEN), run by the generator after the node contract on every shell build:

- RED, the S0 shell with the new guard module only (`blender --background --factory-startup --python tools/blender/generate.py -- --target sedan-corolla --out tools/blender/out`): `98 paint face(s) sit inside the wheel arches`, `the flank is straight (largest deviation 0.0 mm, need 8 mm)`, `the nose is blunt: the fascia is 0.322 m tall at the tip against 0.669 m half a metre back (limit 45%)`, `21 glass face(s) are not backed by the paint surface 4 to 50 mm behind them`, `171 cabin face(s) are buried below the beltline (z < 0.87)`.
- GREEN: the refined generator builds with `contract OK` (`assert_contract` and the look guards).

Honest reading of the result (my assessment, the verdict is the user's): the shell now reads as a deliberate compact sedan, not a toy: clean greenhouse with raked pillars and inset glass, a visible shoulder line, rounded leading edges, dark wheel wells, lamps and grille that follow the nose. It is stylized-clean rather than showroom-premium. Remaining weaknesses seen in the screenshots: a small pinched fold at the lower front and rear corners where the rounded profile meets the flank crease (cosmetic, visible only from the front three-quarter and rear views), the windshield and rear glass are chamfered octagons rather than smooth curves, there are no door seams, handles or mirrors, and the Workbench renders do not show the PBR materials, so the final judgment needs the app viewer (PR 11). No further iteration was run (the pass is capped at three renders).

Deviations: (1) `shell-body` and `shell-cabin` are now open sheets produced by splitting the union, so a thin crisp seam (no bevel) runs along the beltline, which reads as a panel gap; (2) the glass material and every other role are unchanged, but the glass sheets now sit inside pockets of the paint, so the paint behind them shows through the alpha at 38%; if that reads too light in the app, raise the glass alpha in `materials.py` (no name or budget impact); (3) new generator modules `surface.py`, `greenhouse.py`, `fascia.py` and `looks.py`; the `loft.RING_POINTS` and edge-index constants went away because `loft.loft` now takes rings of any length.

## Proportions pass (11.9)

Date: 2026-11-24 | Branch: `feat/vpb-11-viewer-container` | Blender 5.2.3 LTS CLI | Generator `1.0.0` | Decision: the user's 2026-11-24 bounded pass after viewing the shell in the app (task 11.9).

Why: in the viewer the Corolla read as a retro long-hood coupe (low pointed nose, cabin set back, flat hood), the glass read as opaque gray-blue panels, and the car filled only about half of the stage width.

Screenshots, git-ignored, regenerate with `--screenshots`: shell renders `twines/tools/blender/out/screenshots/v3/`, `v3b/`, `v3c/` (Workbench, no PBR); the in-app renders (the ones that count for the glass and the framing) are in the scratchpad `viewer/v3/` folder named in the task 11.9 evidence.

| Item | Before (4.10) | After (11.9) |
|------|---------------|--------------|
| Cowl (windshield base) x | 0.90 m (cabin front at 66.9% of the length from the tail) | 1.15 m (about 72%) |
| Roof front and rear x | 0.20 and -0.95 | 0.30 and -0.90 (arched, peak 55% back from the rear end, 4 and 2.5 cm drops at the ends) |
| Rear window base x | -1.50 | -1.55 |
| Nose, hood, beltline, deck, tail heights | 0.64, 0.93, 0.95, 0.96, 0.80 | 0.74, 0.95, 0.97, 0.98, 0.84 |
| B pillar x | -0.33 | -0.25 |
| Engine-bay placement | `[1.0, 0.55, 0]` | `[1.4, 0.5, 0]` (under the shorter hood) |
| Raw triangles and bytes | 11,532 and 225,408 | 8,216 and 178,124 |
| Optimized bytes | 74,840 | 62,636 |
| Glass material | base `(0.06, 0.09, 0.13)`, alpha 0.38, roughness 0.08, over paint | base `(0.025, 0.04, 0.06)`, alpha 0.8, roughness 0.04, over dark pockets |
| Look guards | 5 | 8 (cab-forward, roof arch, dark glass interior added) |
| Overview camera | position `(5, 2.8, 5)`, car about 50% of the stage width | same direction, distance from the stage aspect (5.66 on 476 by 298), car about 66% |

What changed in the generator (all generic, the other six shells reuse it):

- `loft.smooth`: a monotone cubic profile curve (no flat spot at every control point). The body top line and the roof use it, so the hood falls in one line from the cowl to the nose instead of stepping, and the roof is an arch (`ROOF_PEAK`, `ROOF_DROP`) instead of a flat slab.
- `shell._body_top` derives the hood from the cowl position and the nose height, so a preset only moves the cowl and the nose to change the hood length.
- The glass pockets are tagged with their own work slot and extracted into `shell-trim` (dark), so every window is tinted glass in front of a dark interior, with a dark bezel, not glass over paint.
- Three new look guards in `looks.py`: the cabin front must be at least 72% of the length from the tail, the roof centre at least 15 mm above the mean of two probes near its ends, and every glass face backed by dark trim rather than paint.

Finding about 4.10 (corrected here): the body/cabin split by material index never worked on Blender 5.2.3. Blender's boolean maps the operand's material slots by material identity, and both work slots held the same `paint` material, so the union put every face in slot 0, `shell-cabin` was an empty mesh (it still exported as a node) and the buried-faces guard passed vacuously. The work meshes now carry three distinct work materials (removed at the end of the build), so `shell-cabin` is a real mesh and that guard now checks something.

Remaining weaknesses (my assessment, the verdict is the user's): a small facet fold under the front headlamp at the lower front corner (two attempts, scaling the corner radii and fading the flank crease at the ends, did not remove it and were reverted; the cause is probably the plan-width curve at the nose, not the radii), slight jags where the cabin emerges from the hood at the base of each A pillar, a flat paint wedge at the windshield base, and still no mirrors, door seams or handles.
