"""Parametric shell built from a preset (Blender space: Z up, +X front; the exporter writes Y up).

Pieces, all children of one ``shell`` root: ``shell-body`` and ``shell-cabin`` (paint), ``shell-glass``,
``shell-trim`` (dark decals and the wheel wells) and ``shell-lights``. ``anchor-*`` empties come from the preset.

The rear of the body follows the preset's ``cargo`` (task 15.2): ``trunk`` is the closed boot of a sedan, ``hatch``
ends the cabin in a steep rear window over a near-vertical tailgate (hatchback and SUV, which differ in their
proportions only) and ``bed`` stops the cabin at the cab and cuts an open box behind it, lined in dark trim.

How the look is made (task 4.10):

1. Two lofts, the body (rounded ends, a character line along the flank, a crowned top) and the cabin, are
   joined by one exact boolean union, so the beltline is a clean crease instead of two overlapping meshes.
2. The wheel arches are subtracted in the same pass.
3. Glass grids are cast onto that surface; their slabs are subtracted as pockets and the glass sheets sit
   inside the pockets.
4. The pockets are dark trim, so the glass is tinted glass in front of a dark interior, not a painted panel.
5. Lamps, grille, intake, bumper insert and sills are decals cast onto the final surface.
6. The union is split by material index into body and cabin, and the faces inside the wheel arches move to the
   dark trim piece, so the wells read as wells.
"""

import math

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

from . import fascia, greenhouse, loft, materials, naming, scene, surface

PAINT, CABIN, POCKET = 0, 1, 2  # material slots of the work meshes: the union keeps them apart by material identity
WORK_MATERIALS = tuple(f"twines-gen-work-{name}" for name in ("body", "cabin", "pocket"))
PILLAR_B_HALF_WIDTH = 0.05
CABIN_SINK = 0.12  # how far the cabin base sits below the beltline, hidden inside the body
CABIN_TOP_SINK = 0.04  # the cabin ends this far below the hood and the deck, so it emerges cleanly
END_ROUND = 0.2  # length over which the nose and the tail round off in profile
MIN_TIP = 0.25  # the fascia never shrinks below this fraction of its height
ENDS = (0.0, 0.012, 0.035, 0.07, 0.115, 0.17, 0.24, 0.34)
# (height along the flank from 0 to 1, outward offset in metres): a belly, then a crease and a small tuck.
FLANK = ((0.22, 0.008), (0.5, 0.013), (0.72, 0.017), (0.78, -0.004))
CABIN_FRONT, CABIN_REAR, CABIN_ROOF = 14, 10, 12  # cabin stations along the windshield, the rear window and the roof
MIDDLE_STATIONS = 54  # body stations between the two ends; twice as many as before so the beltline crease is not jagged
FLANK_FADE = 0.6  # the character line reaches its full offset this far from each end
CROWN, ROOF_CROWN = 0.012, 0.02
ROOF_PEAK = 0.55  # the roof is highest this far from its rear end, as a fraction of its length
ROOF_DROP = (0.04, 0.025)  # how far below the full height the rear and front ends of the roof sit: the arch
ARCH_LIFT = 0.012  # the arch centre sits a little above the axle
ARCH_INNER_Y, ARCH_DEPTH = 0.60, 0.40  # the wells stop 6 cm behind the tire, not at the middle of the car
SOFTEN_WIDTH = 0.010
MIRROR_BEHIND_COWL, MIRROR_ABOVE_BELT = 0.3, 0.03  # a mirror sits this far behind the cowl and above the beltline
PLAN_TIP = (0.74, 0.72)  # the half width at the tail and at the nose, as a fraction of the full half width
PLAN_ROUND = 0.5  # length over which the body turns from the tip to its full width
PLAN_ENDS = (0.0, 0.012, 0.035, 0.07, 0.12, 0.2, 0.3, 0.4, 0.5)
DECK_RUN = {"trunk": 0.4, "bed": 0.12}  # how far from the tail the deck (or the bed rail) reaches its full height
BED_FRONT_WALL = 0.04  # the wall between the bed and the back of the cab
BED_ABOVE = 0.4  # the bed cutter rises this far above the rails, so it opens the top cleanly


def _axles(d):
    half = d["length"] / 2
    return half - d["frontOverhang"], -half + d["rearOverhang"]


def arch_circles(preset):
    """The wheel-arch circles as ``(axle x, centre z, radius)`` in Blender space."""
    d, p = preset.dimensions, preset.profile
    return [(x, d["wheelRadius"] + ARCH_LIFT, d["wheelRadius"] + p["archClearance"]) for x in _axles(d)]


def _tip(e):
    """Height factor at distance ``e`` from the end of the car: a quarter-ellipse rounding of the profile."""
    if e >= END_ROUND:
        return 1.0
    return max(MIN_TIP, math.sqrt(1 - (1 - e / END_ROUND) ** 2))


def _rear_top(d, p, cargo):
    """The body's top line at the rear, tail first: a short deck or bed rail, or (``hatch``) the tailgate lip."""
    half = d["length"] / 2
    if cargo == "hatch":  # the cabin runs back to the tailgate, so the body rises to the window base in one line
        return [(-half, p["tailHeight"]), (p["rearWindowBaseX"], p["deckHeight"])]
    return [(-half, p["tailHeight"]), (-half + DECK_RUN[cargo], p["deckHeight"]), (p["rearWindowBaseX"], p["deckHeight"])]


def _fade(e):
    """0 at the end of the car rising to 1 over ``FLANK_FADE`` metres (smoothstep): the character line dies out before the corner."""
    t = min(1.0, e / FLANK_FADE)
    return t * t * (3 - 2 * t)


def _body_top(d, p, cargo="trunk"):
    """The body's top line, tail to nose: a short deck, then a hood that falls in one line from the cowl to the nose."""
    half = d["length"] / 2
    hood_run = half - p["windshieldBaseX"]
    return [*_rear_top(d, p, cargo),
            (p["windshieldBaseX"], p["hoodHeight"]),
            (p["windshieldBaseX"] + hood_run * 0.5, p["hoodHeight"] - (p["hoodHeight"] - p["noseHeight"]) * 0.30),
            (half - 0.3, p["noseHeight"] + 0.07), (half, p["noseHeight"])]


def _plan(d):
    """The body's half width against x as a fraction of the full half width, ascending x.

    Each end is a quarter ellipse over ``PLAN_ROUND`` metres that starts across the car, so the nose and the tail
    turn into the flank in one rounded sweep: the earlier hand-placed points left a visible fold at the front
    lower corner (task 15.10).
    """
    half = d["length"] / 2

    def corner(e, tip):
        return tip + (1 - tip) * math.sqrt(1 - (1 - e / PLAN_ROUND) ** 2)

    rear = [(-half + e, corner(e, PLAN_TIP[0])) for e in PLAN_ENDS]
    front = [(half - e, corner(e, PLAN_TIP[1])) for e in reversed(PLAN_ENDS)]
    return rear + front


def _body_stations(d, p, cargo="trunk"):
    half, hw = d["length"] / 2, d["width"] / 2
    top = _body_top(d, p, cargo)
    bottom = [(-half, 0.3), (-half + 0.35, d["groundClearance"]), (half - 0.35, d["groundClearance"]), (half, 0.32)]
    plan = _plan(d)
    front = [half - e for e in ENDS]
    rear = [-half + e for e in reversed(ENDS)]
    middle = [front[-1] + (rear[0] - front[-1]) * i / MIDDLE_STATIONS for i in range(1, MIDDLE_STATIONS)]
    stations = []
    for x in front + middle + rear:
        z0, z1 = loft.curve(x, bottom), loft.smooth(x, top)
        end = min(half - x, x + half)
        factor = _tip(end)
        fade = _fade(end)
        mid, span = (z0 + z1) / 2, (z1 - z0) / 2 * factor
        stations.append({
            "x": x, "hw_bottom": hw * loft.smooth(x, plan) * (1 - 0.07 * factor), "hw_top": hw * loft.smooth(x, plan),
            "z0": mid - span, "z1": mid + span, "r_bottom": 0.05, "r_top": p["cornerRadius"],
            "flank": tuple((t, dy * fade) for t, dy in FLANK), "crown": CROWN * factor,
        })
    return stations


def _cabin_xs(p):
    front = [p["windshieldBaseX"] + (p["roofFrontX"] - p["windshieldBaseX"]) * i / CABIN_FRONT for i in range(CABIN_FRONT + 1)]
    rear = [p["roofRearX"] + (p["rearWindowBaseX"] - p["roofRearX"]) * i / CABIN_REAR for i in range(CABIN_REAR + 1)]
    span = p["roofFrontX"] - p["roofRearX"]
    roof = [p["roofRearX"] + span * i / CABIN_ROOF for i in range(1, CABIN_ROOF)]
    pillar = [p["pillarBX"] + PILLAR_B_HALF_WIDTH, p["pillarBX"] - PILLAR_B_HALF_WIDTH]
    return sorted({round(x, 4) for x in front + rear + roof + pillar}, reverse=True)


def _cabin_profile(d, p):
    """Return ``(top, width)``: the cabin roof height and half width against x (ascending x)."""
    base = d["width"] / 2 - 0.07
    roof_hw = base - p["tumblehome"]
    peak = p["roofRearX"] + ROOF_PEAK * (p["roofFrontX"] - p["roofRearX"])
    top = [(p["rearWindowBaseX"], p["deckHeight"] - CABIN_TOP_SINK), (p["roofRearX"], d["height"] - ROOF_DROP[0]),
           (peak, d["height"]), (p["roofFrontX"], d["height"] - ROOF_DROP[1]),
           (p["windshieldBaseX"], p["hoodHeight"] - CABIN_TOP_SINK)]
    width = [(p["rearWindowBaseX"], base - 0.12), (p["roofRearX"], roof_hw), (p["roofFrontX"], roof_hw),
             (p["windshieldBaseX"], base - 0.12)]
    return top, width


def _cabin_stations(d, p, xs, top, width):
    base = d["width"] / 2 - 0.07
    z0 = p["beltline"] - CABIN_SINK
    plan = _plan(d)
    return [
        # the cabin base never leaves the body, even where the body tapers toward a tailgate that sits close to the tail
        {"x": x, "hw_bottom": min(base, d["width"] / 2 * loft.smooth(x, plan) - 0.06), "hw_top": loft.curve(x, width),
         "z0": z0, "z1": loft.smooth(x, top),
         "r_bottom": 0.04, "r_top": p["roofCornerRadius"], "crown": ROOF_CROWN}
        for x in xs
    ]


def _work_object(collection, name, bm):
    """A temporary mesh with one slot per piece (body, cabin, glass pockets) so the union can tell them apart.

    The slots must hold different materials: Blender's boolean maps the operand's slots by material identity,
    so two slots with the same material collapse into slot 0 and every piece comes out as ``PAINT``.
    """
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for work in WORK_MATERIALS:
        mesh.materials.append(bpy.data.materials.get(work) or bpy.data.materials.new(work))
    return scene.new_object(collection, name, mesh)


def _drop_work_materials():
    for work in WORK_MATERIALS:
        material = bpy.data.materials.get(work)
        if material is not None:
            bpy.data.materials.remove(material)


def _discard(*objects):
    for obj in objects:
        mesh = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.meshes.remove(mesh)


def _bed_cutter(collection, preset):
    """The open box of a pickup bed: from the tailgate to the back of the cab, between the side walls, from the floor up.

    Its faces carry ``POCKET``, so after the cut the inside of the bed is dark trim, like a spray-in liner.
    """
    d, p, bed = preset.dimensions, preset.profile, preset.bed
    back, front = -d["length"] / 2 + bed["tailgateThickness"], p["rearWindowBaseX"] - BED_FRONT_WALL
    inner = d["width"] / 2 - bed["wallThickness"]
    bm = bmesh.new()
    top = p["deckHeight"] + BED_ABOVE
    loft.box(bm, ((back + front) / 2, 0.0, (bed["floorHeight"] + top) / 2), (front - back, 2 * inner, top - bed["floorHeight"]))
    for face in bm.faces:
        face.material_index = POCKET
    return _work_object(collection, "detail-work-bed", bm)


def _boolean(body, operation, operand):
    modifier = body.modifiers.new(f"{operation}-{operand.name}", "BOOLEAN")
    modifier.operation, modifier.solver, modifier.object = operation, "EXACT", operand


def _bake(blender_scene, obj):
    """Replace ``obj``'s mesh with its evaluated result and drop its modifiers."""
    view_layer = blender_scene.view_layers[0]
    with bpy.context.temp_override(scene=blender_scene, view_layer=view_layer):
        depsgraph = bpy.context.evaluated_depsgraph_get()
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), depsgraph=depsgraph)
    old = obj.data
    obj.modifiers.clear()
    obj.data = mesh
    bpy.data.meshes.remove(old)
    mesh.name = obj.name


def _arch_cutter(collection, preset):
    d = preset.dimensions
    bm = bmesh.new()
    for axle_x, center_z, radius in arch_circles(preset):
        for side in (1, -1):
            loft.cylinder_y(bm, (axle_x, side * (ARCH_INNER_Y + ARCH_DEPTH / 2), center_z), radius, ARCH_DEPTH)
    for face in bm.faces:
        face.smooth = True
    return _work_object(collection, "detail-work-arches", bm)


def _in_a_well(verts, center, circles, hw):
    if not ARCH_INNER_Y - 0.005 <= abs(center.y) <= hw + 0.02:
        return False
    return any(
        all(((v.x - cx) ** 2 + (v.z - cz) ** 2) ** 0.5 <= radius + 0.003 for v in verts) for cx, cz, radius in circles
    )


def _take_wells(body_bm, preset):
    """Remove the faces inside the wheel arches from ``body_bm`` and return them as their own bmesh."""
    circles, hw = arch_circles(preset), preset.dimensions["width"] / 2
    body_bm.verts.index_update()
    wells = [f for f in body_bm.faces if _in_a_well([v.co for v in f.verts], f.calc_center_median(), circles, hw)]
    taken = bmesh.new()
    if wells:
        taken_verts = {}
        for face in wells:
            for v in face.verts:
                if v.index not in taken_verts:
                    taken_verts[v.index] = taken.verts.new(v.co)
        for face in wells:
            taken.faces.new([taken_verts[v.index] for v in face.verts]).smooth = True
        bmesh.ops.delete(body_bm, geom=wells, context="FACES")
    return taken


def _mirrors(bm, preset):
    """A wing mirror on each side at the foot of the A pillar: a housing on a short stalk, painted like the body."""
    p = preset.profile
    base = preset.dimensions["width"] / 2 - 0.07  # the half width of the cabin at its base
    x, z = p["windshieldBaseX"] - MIRROR_BEHIND_COWL, p["beltline"] + MIRROR_ABOVE_BELT
    for side in (1, -1):
        loft.box(bm, (x, side * (base + 0.05), z), (0.14, 0.09, 0.08))  # housing
        loft.box(bm, (x + 0.02, side * (base - 0.02), z - 0.03), (0.07, 0.08, 0.025))  # stalk


def _place_anchors(collection, preset):
    to_blender = Matrix.Rotation(math.radians(90), 4, "X")  # glTF Y-up space to Blender Z-up space
    # A transform written in glTF axes becomes C @ T @ C^-1 in Blender axes, so the exporter's own
    # Y-up conversion hands back exactly the preset transform.
    for assembly, transforms in preset.placements.items():
        for index, t in enumerate(transforms):
            anchor = scene.new_object(collection, naming.anchor_name(assembly, index))
            anchor.empty_display_type, anchor.empty_display_size = "ARROWS", 0.12
            local = Matrix.LocRotScale(Vector(t["position"]), Euler(t["rotation"], "XYZ"), Vector(t["scale"]))
            anchor.matrix_world = to_blender @ local @ to_blender.inverted()


def _paint_surface(blender_scene, collection, preset):
    """Union the body and the cabin, cut the arches and the glass pockets; return the baked work object."""
    d, p = preset.dimensions, preset.profile
    body_bm = bmesh.new()
    loft.loft(body_bm, _body_stations(d, p, preset.cargo))
    body = _work_object(collection, "detail-work-body", body_bm)

    xs = _cabin_xs(p)
    top, width = _cabin_profile(d, p)
    cabin_bm = bmesh.new()
    loft.loft(cabin_bm, _cabin_stations(d, p, xs, top, width))
    for face in cabin_bm.faces:
        face.material_index = CABIN
    cabin = _work_object(collection, "detail-work-cabin", cabin_bm)
    arches = _arch_cutter(collection, preset)
    _boolean(body, "UNION", cabin)
    _boolean(body, "DIFFERENCE", arches)
    bed = _bed_cutter(collection, preset) if preset.cargo == "bed" else None
    if bed is not None:
        _boolean(body, "DIFFERENCE", bed)
    _bake(blender_scene, body)
    _discard(cabin, arches, *([bed] if bed is not None else []))

    glass_bm, pockets_bm = greenhouse.build(surface.Surface(body), top, width, d, p, pocket_index=POCKET)
    pockets = _work_object(collection, "detail-work-pockets", pockets_bm)
    _boolean(body, "DIFFERENCE", pockets)
    _bake(blender_scene, body)
    _discard(pockets)
    return body, glass_bm


def build(preset, blender_scene, collection):
    """Build the whole shell for ``preset`` inside ``collection``."""
    root = scene.new_object(collection, naming.SHELL_ROOT)
    root.empty_display_type = "PLAIN_AXES"

    work, glass_bm = _paint_surface(blender_scene, collection, preset)
    trim_bm, lights_bm = fascia.build(surface.Surface(work), preset)
    work_bm = bmesh.new()
    work_bm.from_mesh(work.data)
    cabin_bm, body_bm, pockets_bm = loft.extract(work_bm, CABIN), loft.extract(work_bm, PAINT), loft.extract(work_bm, POCKET)
    work_bm.free()
    _discard(work)
    wells_bm = _take_wells(body_bm, preset)
    loft.append(trim_bm, wells_bm)
    loft.append(trim_bm, pockets_bm)  # the pockets around the glass are dark, so the glass reads as tinted, not painted
    wells_bm.free()
    pockets_bm.free()
    _mirrors(body_bm, preset)

    scene.soften(scene.mesh_object(collection, "shell-body", body_bm, "paint", root), SOFTEN_WIDTH)
    scene.soften(scene.mesh_object(collection, "shell-cabin", cabin_bm, "paint", root), SOFTEN_WIDTH)
    scene.mesh_object(collection, "shell-glass", glass_bm, "glass", root)
    scene.mesh_object(collection, "shell-trim", trim_bm, "trim-dark", root)
    scene.mesh_object(collection, "shell-lights", lights_bm, "lens", root)
    _place_anchors(collection, preset)
    _drop_work_materials()
