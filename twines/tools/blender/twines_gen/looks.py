"""Look guards that run after the node contract, before every shell export (task 4.10).

They turn the visible defects of the first parametric shell into measurable rules, so a regression fails
loudly instead of waiting for someone to look at a screenshot:

- the wheel arches carry no paint inside (a flat paint disc behind the wheel read as an empty hole);
- the flank has a character line (a straight flank reads as a toy);
- the nose is rounded in profile (a flat, tall fascia reads as blunt and boxy);
- every glass panel is backed by the shell surface a few centimetres behind it, so it follows the
  greenhouse and sits inset (a glass box face floating over a hollow cabin does not);
- no paint face is buried under the beltline (the cabin and the body are one clean union, no jagged crease).

Task 11.9 adds three more, after the shell was seen in the app:

- the cabin sits forward (a long hood with the cabin set back reads as a retro coupe, not a modern sedan);
- the roof has an arch (a flat slab roof reads as a box);
- the glass is backed by a dark interior, not by paint (glass over paint reads as an opaque gray panel).

All rules read the generated meshes before the exporter applies its modifiers.

Task 16.10 adds one for the assemblies: the hotspots of two parts of one assembly are at least 15 cm apart
(the engine-oil and spark-plugs anchors were 4 cm apart, so the mouse could not reach the one underneath).
"""

import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from . import shell

ARCH_Y_MIN = 0.62  # arch faces start here; the underbody at |y| below this is not part of the wells
ARCH_TOLERANCE = 0.003
# Where the flank is probed, as fractions of the height between the ground clearance and the beltline (0.18 is z = 0.30 m
# on the Corolla): a taller body gets its probes spread over its own flank, not over the same absolute heights.
FLANK_SAMPLES = (0.18, 0.30, 0.43, 0.55, 0.70)
MIN_FLANK_DEVIATION = 0.008
MAX_NOSE_TAPER = 0.45  # fascia height at the tip, as a fraction of the height half a metre behind it
GLASS_BACKING = (0.204, 0.25)  # distance from 0.2 m above a glass face to the paint behind it, in metres
BELT_MARGIN = 0.08
# The front of the cabin, measured from the tail, as a fraction of the car length. A pickup carries a long bed behind
# its cab, so its cab may sit further back than a sedan's.
MIN_CAB_FORWARD = {"trunk": 0.72, "hatch": 0.72, "bed": 0.66}
MIN_ROOF_ARCH = 0.015  # the roof centre rises at least this far above the mean of two probes near its ends, metres
ROOF_PROBE = 0.12  # how far inside the roof ends those two probes sit
# Two part hotspots of one assembly at least this far apart (metres): a hotspot button is about 22 px with its ring and
# the engine bay focus framing shows about 185 px per metre, so one button is about 12 cm and 15 cm leaves a quarter of
# a button of margin: no button covers the center of another.
MIN_PART_SEPARATION = 0.15


class LookError(Exception):
    """Raised with every violated look rule, one per line."""


def _where(point):
    return f"x={point.x:.2f}, y={point.y:.2f}, z={point.z:.2f}"


def _pieces(collection, *names):
    by_name = {o.name: o for o in collection.all_objects}
    return [by_name[n] for n in names if n in by_name]


def _surface(objects):
    """A BVH over the base meshes of ``objects`` (the generator parents everything to an identity root)."""
    bm = bmesh.new()
    for obj in objects:
        bm.from_mesh(obj.data)
    tree = BVHTree.FromBMesh(bm)
    bm.free()
    return tree


def _faces(obj):
    """Yield ``(center, normal, vertices)`` for every polygon of ``obj``'s base mesh."""
    verts = obj.data.vertices
    for poly in obj.data.polygons:
        yield Vector(poly.center), Vector(poly.normal), [Vector(verts[i].co) for i in poly.vertices]


def _check_wells(collection, preset, problems):
    circles, hw = shell.arch_circles(preset), preset.dimensions["width"] / 2
    inside = 0
    for obj in _pieces(collection, "shell-body", "shell-cabin"):
        for center, _normal, verts in _faces(obj):
            if not ARCH_Y_MIN <= abs(center.y) <= hw + 0.02:
                continue
            if any(all(((v.x - cx) ** 2 + (v.z - cz) ** 2) ** 0.5 <= r + ARCH_TOLERANCE for v in verts) for cx, cz, r in circles):
                inside += 1
    if inside:
        problems.append(f"{inside} paint face(s) sit inside the wheel arches; the wells must be dark trim")


def _check_flank(collection, preset, problems):
    body = _pieces(collection, "shell-body")
    if not body:
        problems.append("no 'shell-body' piece to check the flank on")
        return
    tree = _surface(body)
    floor, belt = preset.dimensions["groundClearance"], preset.profile["beltline"]
    heights = [floor + fraction * (belt - floor) for fraction in FLANK_SAMPLES]
    ys = []
    for z in heights:
        hit = tree.ray_cast(Vector((0.0, 3.0, z)), Vector((0.0, -1.0, 0.0)))
        if hit[0] is None:
            problems.append(f"flank probe at z={z:.2f} found no surface")
            return
        ys.append(hit[0].y)
    z0, z1 = heights[0], heights[-1]
    deviation = max(abs(y - (ys[0] + (ys[-1] - ys[0]) * (z - z0) / (z1 - z0))) for z, y in zip(heights, ys))
    if deviation < MIN_FLANK_DEVIATION:
        problems.append(f"the flank is straight (largest deviation {deviation * 1000:.1f} mm, need {MIN_FLANK_DEVIATION * 1000:.0f} mm): no character line")


def _height_at(tree, x):
    top = tree.ray_cast(Vector((x, 0.0, 3.0)), Vector((0.0, 0.0, -1.0)))[0]
    bottom = tree.ray_cast(Vector((x, 0.0, -3.0)), Vector((0.0, 0.0, 1.0)))[0]
    return None if top is None or bottom is None else top.z - bottom.z


def _check_nose(collection, preset, problems):
    body = _pieces(collection, "shell-body")
    if not body:
        return
    tree = _surface(body)
    half = preset.dimensions["length"] / 2
    tip, reference = _height_at(tree, half - 0.012), _height_at(tree, half - 0.5)
    if tip is None or reference is None:
        problems.append("nose probe found no surface")
    elif tip > MAX_NOSE_TAPER * reference:
        problems.append(f"the nose is blunt: the fascia is {tip:.3f} m tall at the tip against {reference:.3f} m half a metre back (limit {MAX_NOSE_TAPER:.0%})")


def _check_glass(collection, problems):
    glass = _pieces(collection, "shell-glass")
    paint = _pieces(collection, "shell-body", "shell-cabin", "shell-trim")
    if not glass or not glass[0].data.polygons:
        problems.append("the shell has no glass")
        return
    tree = _surface(paint)
    loose = []
    for center, normal, _verts in _faces(glass[0]):
        hit = tree.ray_cast(center + normal * 0.2, -normal)
        if hit[0] is None or not GLASS_BACKING[0] <= hit[3] <= GLASS_BACKING[1]:
            loose.append(center)
    if loose:
        problems.append(
            f"{len(loose)} glass face(s) are not backed by the paint surface 4 to 50 mm behind them (they do not follow the greenhouse); "
            f"the first at {_where(loose[0])}"
        )


def _check_cab_forward(collection, preset, problems):
    cabin = _pieces(collection, "shell-cabin")
    if not cabin or not cabin[0].data.vertices:
        problems.append("no 'shell-cabin' piece to check the cabin position on")
        return
    length = preset.dimensions["length"]
    front = max(v.co.x for v in cabin[0].data.vertices)
    fraction = (front + length / 2) / length
    need = MIN_CAB_FORWARD[preset.cargo]
    if fraction < need:
        problems.append(f"the cabin sits too far back: its front is at {fraction:.1%} of the car length from the tail (need {need:.0%}), so the hood reads long")


def _check_roof_arch(collection, preset, problems):
    cabin = _pieces(collection, "shell-cabin")
    if not cabin:
        return
    tree = _surface(cabin)
    p = preset.profile
    xs = (p["roofRearX"] + ROOF_PROBE, (p["roofRearX"] + p["roofFrontX"]) / 2, p["roofFrontX"] - ROOF_PROBE)
    tops = [tree.ray_cast(Vector((x, 0.0, 3.0)), Vector((0.0, 0.0, -1.0)))[0] for x in xs]
    if any(t is None for t in tops):
        problems.append("roof probe found no surface")
        return
    arch = tops[1].z - (tops[0].z + tops[2].z) / 2
    if arch < MIN_ROOF_ARCH:
        problems.append(f"the roof is flat (arch {arch * 1000:.1f} mm, need {MIN_ROOF_ARCH * 1000:.0f} mm)")


def _check_glass_interior(collection, problems):
    glass = _pieces(collection, "shell-glass")
    paint, dark = _pieces(collection, "shell-body", "shell-cabin"), _pieces(collection, "shell-trim")
    if not glass or not glass[0].data.polygons or not paint or not dark:
        return
    paint_tree, dark_tree = _surface(paint), _surface(dark)
    painted = []
    for center, normal, _verts in _faces(glass[0]):
        start, back = center + normal * 0.2, -normal
        on_dark, on_paint = dark_tree.ray_cast(start, back), paint_tree.ray_cast(start, back)
        if on_dark[0] is None or (on_paint[0] is not None and on_paint[3] < on_dark[3]):
            painted.append(center)
    if painted:
        problems.append(
            f"{len(painted)} glass face(s) are backed by paint, not a dark interior: the glass reads as a flat painted panel; "
            f"the first at {_where(painted[0])}"
        )


def _check_buried(collection, preset, problems):
    floor = preset.profile["beltline"] - BELT_MARGIN
    buried = [center for obj in _pieces(collection, "shell-cabin") for center, _n, _v in _faces(obj) if center.z < floor]
    if buried:
        first = buried[0]
        problems.append(
            f"{len(buried)} cabin face(s) are buried below the beltline (z < {floor:.2f}): body and cabin are not one clean union "
            f"(the first at {_where(first)})"
        )


def assert_shell_look(collection, preset) -> None:
    """Fail loudly unless the shell in ``collection`` satisfies every look rule."""
    problems = []
    _check_wells(collection, preset, problems)
    _check_flank(collection, preset, problems)
    _check_nose(collection, preset, problems)
    _check_glass(collection, problems)
    _check_buried(collection, preset, problems)
    _check_cab_forward(collection, preset, problems)
    _check_roof_arch(collection, preset, problems)
    _check_glass_interior(collection, problems)
    if problems:
        raise LookError(f"look rules violated in '{collection.name}':\n  " + "\n  ".join(problems))


def _part_anchor(obj):
    """Where the app puts the hotspot of a part: the top of its bounding box, centered on the other two axes."""
    coords = [v.co for v in obj.data.vertices]
    xs, ys, zs = [c.x for c in coords], [c.y for c in coords], [c.z for c in coords]
    return Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, max(zs)))


def assert_assembly_look(collection, assembly) -> None:
    """Fail loudly unless every part hotspot of ``assembly`` can be clicked on its own.

    The anchors of two parts of one assembly must be at least ``MIN_PART_SEPARATION`` apart (the same number as
    ``MIN_PART_ANCHOR_SEPARATION`` in ``budgets.ts``). Distances do not depend on the axis convention, so they
    are measured in Blender space.
    """
    parts = sorted((o for o in collection.all_objects if o.name.startswith("part-") and o.data is not None), key=lambda o: o.name)
    anchors = [(o.name[len("part-"):], _part_anchor(o)) for o in parts]
    problems = []
    for index, (first, a) in enumerate(anchors):
        for second, b in anchors[index + 1:]:
            distance = (a - b).length
            if distance < MIN_PART_SEPARATION - 1e-9:
                problems.append(f"parts '{first}' and '{second}' have anchors {distance * 1000:.0f} mm apart; their hotspots need at least {MIN_PART_SEPARATION * 1000:.0f} mm so each can be clicked")
    if problems:
        raise LookError(f"look rules violated in assembly '{assembly}':\n  " + "\n  ".join(problems))


__all__ = ["LookError", "assert_assembly_look", "assert_shell_look"]
