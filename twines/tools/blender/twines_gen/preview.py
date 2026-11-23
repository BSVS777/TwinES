"""Viewport-style PNG previews for the sign-off, rendered with the Workbench engine (works headless).

The camera and the light live in their own ``twines-gen-preview`` collection of the ``twines-gen`` scene, so
the exported collection stays free of cameras and lights and no other scene is touched.
"""

import math
from pathlib import Path

import bpy
from mathutils import Vector

PREVIEW_COLLECTION = "twines-gen-preview"
RESOLUTION = (1280, 800)
BACKGROUND = (0.86, 0.88, 0.92)
FIT = 3.3  # camera distance as a multiple of the bounding radius

# (azimuth in degrees from +X toward +Y, elevation in degrees, distance factor)
SHELL_VIEWS = {
    "front-three-quarter": (35, 16, 1.0),
    "side": (90, 2, 1.0),
    "top": (90, 89, 1.0),
    "rear": (150, 14, 1.0),
}
ENGINE_BAY_VIEWS = {"three-quarter": (28, 42, 1.0), "top": (90, 89, 1.0), "front": (5, 25, 1.0)}
WHEEL_BRAKE_VIEWS = {"outer": (-62, 12, 1.0), "inner": (62, 18, 1.0), "inner-close": (50, 10, 0.55)}
VIEWS = {"shell": SHELL_VIEWS, "engine-bay": ENGINE_BAY_VIEWS, "wheel-brake": WHEEL_BRAKE_VIEWS}


def _bounds(collection):
    corners = [obj.matrix_world @ Vector(c) for obj in collection.all_objects if obj.type == "MESH" for c in obj.bound_box]
    low = Vector(min(c[i] for c in corners) for i in range(3))
    high = Vector(max(c[i] for c in corners) for i in range(3))
    return (low + high) / 2, (high - low).length / 2


def _use_workbench(render):
    """Select the Workbench engine. The class-level enum under-reports, so assign and read the error."""
    try:
        render.engine = "BLENDER_WORKBENCH"
    except TypeError as error:
        raise RuntimeError(f"this Blender has no Workbench engine under that name: {error}") from error


def _stage(scene):
    collection = bpy.data.collections.get(PREVIEW_COLLECTION) or bpy.data.collections.new(PREVIEW_COLLECTION)
    if collection.name not in scene.collection.children:
        scene.collection.children.link(collection)
    for obj in list(collection.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    camera = bpy.data.objects.new("preview-camera", bpy.data.cameras.new("preview-camera"))
    collection.objects.link(camera)
    scene.camera = camera
    _use_workbench(scene.render)
    scene.render.resolution_x, scene.render.resolution_y = RESOLUTION
    scene.render.film_transparent = False
    world = scene.world or bpy.data.worlds.new("twines-gen-preview")
    world.color = BACKGROUND
    scene.world = world
    shading = scene.display.shading
    shading.light, shading.color_type = "STUDIO", "MATERIAL"
    shading.show_object_outline = True
    return camera


def render_views(scene, collection, kind, out_dir, prefix):
    """Render every standard view of ``kind`` (``shell``, ``engine-bay`` or ``wheel-brake``); return the paths."""
    camera = _stage(scene)
    center, radius = _bounds(collection)
    camera.data.clip_end = 100.0
    paths = []
    for name, (azimuth, elevation, factor) in VIEWS[kind].items():
        a, e = math.radians(azimuth), math.radians(elevation)
        direction = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
        camera.location = center + direction * radius * FIT * factor
        camera.rotation_euler = (center - camera.location).to_track_quat("-Z", "Y").to_euler()
        path = Path(out_dir).resolve() / f"{prefix}-{name}.png"  # Blender resolves relative render paths oddly
        path.parent.mkdir(parents=True, exist_ok=True)
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True, scene=scene.name)
        paths.append(path)
    return paths
