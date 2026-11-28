"""Entry point shared by the Blender MCP, the Text Editor and the command line (Decision 8)."""

import argparse
import importlib
import json
import sys
from pathlib import Path

# Reload order: dependencies before dependents.
MODULES = ("naming", "presets", "materials", "scene", "loft", "surface", "greenhouse", "fascia", "shell", "assemblies", "looks", "export", "preview")


def reload_all():
    """Reload every generator module so edits are picked up inside a live Blender session."""
    package = __package__ or "twines_gen"
    importlib.invalidate_caches()
    for name in MODULES:
        qualified = f"{package}.{name}"
        if qualified in sys.modules:
            importlib.reload(sys.modules[qualified])
        else:
            importlib.import_module(qualified)


def _parse(argv):
    parser = argparse.ArgumentParser(prog="generate.py")
    parser.add_argument(
        "--target", default="all",
        help="a preset id (for example sedan-corolla), an assembly (engine-bay or wheel-brake), or 'all'",
    )
    parser.add_argument("--out", required=True, help="folder for the raw exports (git-ignored)")
    parser.add_argument("--screenshots", help="optional folder for the sign-off PNG previews (git-ignored)")
    return parser.parse_args(argv)


def _targets(target, presets, naming):
    if target == "all":
        return presets.available_ids() + sorted(naming.ASSEMBLY_PARTS)
    return [target]


def _build(target, blender_scene, collection, presets, naming, shell, assemblies, looks):
    """Build one target, check its node contract and return its preview kind."""
    if target in naming.ASSEMBLY_PARTS:
        assemblies.build(target, presets.load(assemblies.REFERENCE_PRESET), collection)
        naming.assert_assembly_contract(collection, target)
        looks.assert_assembly_look(collection, target)
        return target
    preset = presets.load(target)
    shell.build(preset, blender_scene, collection)
    naming.assert_contract(collection, preset)
    looks.assert_shell_look(collection, preset)
    return "shell"


def main(argv):
    from . import assemblies, export, looks, naming, presets, preview, scene, shell

    args = _parse(argv)
    reports = {}
    for target in _targets(args.target, presets, naming):
        blender_scene, collection = scene.prepare()
        kind = _build(target, blender_scene, collection, presets, naming, shell, assemblies, looks)
        path = export.export_glb(blender_scene, collection, Path(args.out) / f"{target}.glb")
        reports[target] = export.describe_glb(path)
        print(f"[twines-gen] {target}: contract OK, exported {path}")
        if args.screenshots:
            for image in preview.render_views(blender_scene, collection, kind, args.screenshots, target):
                print(f"[twines-gen] {target}: screenshot {image}")
    print("[twines-gen] report " + json.dumps(reports, indent=2))
    return reports
