# TwinES vehicle asset generator

A Blender script that builds the stylized vehicle shells and the two system assemblies (engine bay, wheel with brake) from small JSON presets and exports them as GLB. The raw exports stay local; the optimized GLBs that the app serves are produced by the Node pipeline from a later change step.

- **Blender version**: pinned to **5.2.x** (developed and checked on 5.2.3 LTS). Other versions may work, but the export keywords are validated against the installed exporter and the script fails loudly when one is missing.
- **Conventions**: 1 unit = 1 m, the front of the vehicle at +X, Blender builds Z-up and the exporter writes Y-up. Node names follow the contract in `twines_gen/naming.py` (`shell`, `shell-<piece>`, `anchor-<assembly>-<n>`, `asm-<assembly>`, `part-<partId>`, `detail-<name>`). No manufacturer or model name may appear in any node, mesh or material name.
- **Safety**: everything is built inside a dedicated scene and collection called `twines-gen`. The script never touches other scenes or collections, so it is safe in a Blender session with open work. A material named after a role (`paint`, `glass`, ...) that already exists and was not created by the generator makes the run stop with a clear error.

## Layout

```
generate.py            entry point for the command line and the Text Editor
twines_gen/            the generator package (run, scene, naming, looks, materials, presets, loft, surface, greenhouse, fascia, shell, assemblies, export, preview)
presets/<id>.json      one preset per shell; also read by the app manifest (the `assemblies` section holds the assembly sizes)
out/                   raw exports and screenshots (git-ignored)
```

## Run it

### Command line (reference run)

From the `twines/` folder:

```
blender --background --factory-startup --python tools/blender/generate.py -- --target sedan-corolla --out tools/blender/out
```

`--target` is a preset id (a shell), `engine-bay`, `wheel-brake` or `all` (every preset plus both assemblies). The assemblies are built from the reference preset `sedan-corolla`; each shell positions them with its `placements`. Add `--screenshots tools/blender/out/screenshots` to also render the sign-off PNG views with the Workbench engine (headless). `--factory-startup` removes user add-ons and preferences so runs are deterministic. Every shell also passes the look guards of `twines_gen/looks.py` (dark wheel wells, a flank character line, a rounded nose, glass backed by the shell behind it and by a dark interior, one clean body and cabin union, a cabin that sits forward and an arched roof). On success the run prints `contract OK` per target and a JSON report with the raw triangle count, byte size, node names, materials and glTF extensions of each GLB.

### Blender MCP or any live session

Replace the placeholder with the absolute path of your checkout:

```python
import sys
sys.path.insert(0, r"<absolute path to the repository>/twines/tools/blender")
import twines_gen.run as run
run.reload_all()  # picks up edits made since the last run
run.main(["--target", "sedan-corolla", "--out", r"<absolute path to the repository>/twines/tools/blender/out"])
```

To look at the result, switch the window to the `twines-gen` scene (`bpy.context.window.scene = bpy.data.scenes["twines-gen"]`); the generator itself never changes the active scene.

### Text Editor

1. Open a new text block in Blender's Text Editor and paste the snippet from the previous section with your absolute paths.
2. Press Run Script. (`generate.py` itself reads its arguments after `--`, which only exists on the command line.)

## Add a preset

1. Copy `presets/sedan-corolla.json` to `presets/<id>.json` and set `id` to the same text as the file name.
2. Edit `bodyType`, `dimensions`, `profile`, `cargo`, `assemblies` (keep the same keys) and `placements` (transforms are written in glTF axes: Y up, front at +X, rotation as Euler XYZ in radians).
   - `cargo` is the rear of the body: `trunk` (sedan: a short deck and a closed boot), `hatch` (hatchback and SUV: the cabin runs back to a near-vertical tailgate under a steep rear window, keep that window under about 70 degrees from the horizontal) or `bed` (pickup: the cabin stops at the cab and an open box is cut behind it, lined in dark trim). A `bed` preset also declares a `bed` section with `floorHeight` (above the top of the rear wheel arch), `wallThickness` and `tailgateThickness` in metres; any other cargo must not declare one.
   - `profile.beltline` should sit within about 4 cm of `profile.hoodHeight`, otherwise the base of the cabin sticks out of the hood and the look guard reports buried cabin faces.
   - A wheel larger than the shared wheel assembly (radius 0.32 m) is a uniform `scale` of `wheelRadius / 0.32` on the four `wheel-brake` placements, with the placement `y` equal to `wheelRadius`.
3. Run the generator with `--target <id>`. The `assert_contract` guard stops the run when a name is wrong, a `.001` suffix appears or an anchor does not match the preset.

## Sign-off and screenshot checklist

- [ ] The run printed `contract OK` and the report shows no extension in `extensionsUsed` outside the allow-list.
- [ ] Triangles at most 100,000 and the GLB at most 2.5 MB (the contract check enforces this once the optimized files land).
- [ ] Viewport screenshots from the front three-quarter, side, top and rear, on the `twines-gen` scene (`--screenshots` renders them).
- [ ] Assemblies: `engine-bay` shows six distinguishable `part-*` nodes, `wheel-brake` has `part-tires` and `part-brake-pads`, each part one mesh with one material, and each file at most 1 MB.
- [ ] The shell reads as stylized-premium and the body type is recognizable.
- [ ] No manufacturer or model name in any node, mesh or material name.
