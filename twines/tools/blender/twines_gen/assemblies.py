"""Procedural system assemblies: the engine bay and the wheel with its brake (Decision 9, ASSET-19, ASSET-20).

Each assembly is one ``asm-<assembly>`` root. Every ``part-<partId>`` child is a single mesh with a single
material (one primitive), so it can be highlighted and selected alone; ``detail-*`` children are scenery.
Blender space: Z up, +X toward the front of the vehicle, Y lateral. The wheel axis is the Y axis and its
outer side faces -Y, which the exporter writes as glTF +Z (the placement of the wheel at ``z > 0``).
Sizes come from the ``assemblies`` section of the reference preset: positions and box extents of the engine
bay are fractions of its length, width and height; the wheel uses meters.
"""

import math

import bmesh

from . import loft, naming, scene

REFERENCE_PRESET = "sedan-corolla"
SPOKES = 5
TIRE_BEAD = 0.02  # how much narrower the tire is at the rim than at the tread
# Pieces made of boxes get a small bevel; pieces made only of thin cylinders stay as built.
BEVELED = frozenset({"detail-block", "detail-bracket", "part-air-filter", "part-coolant", "part-battery"})


def _bm(*builders):
    bm = bmesh.new()
    for build in builders:
        build(bm)
    return bm


def _engine_pieces(params):
    l, w, h = params["length"], params["width"], params["height"]

    def at(fx, fy, fz):
        return (fx * l, fy * w, fz * h)

    def block(bm):
        loft.box(bm, at(0, 0, -0.06), at(0.5, 0.4, 0.6))
        loft.box(bm, at(0.02, 0, 0.28), at(0.36, 0.3, 0.08))  # head cover

    def hoses(bm):
        loft.cylinder(bm, at(-0.17, -0.26, 0.05), 0.02, 0.13, "y", 12)  # block to coolant tank
        loft.cylinder(bm, at(0.2, 0.227, 0.12), 0.024, 0.1, "y", 12)  # block to air box

    def bracket(bm):
        loft.box(bm, at(0, 0, -0.43), at(0.9, 0.95, 0.06))  # tray under the battery and the block
        loft.box(bm, at(0, 0, -0.34), at(0.3, 0.2, 0.12))  # engine mount

    def spark_plugs(bm):
        for i in range(4):
            x = -0.15 + 0.1 * i
            loft.cylinder(bm, at(x, 0, 0.34), 0.012, 0.1, "z", 12)
            loft.cylinder(bm, at(x, 0, 0.45), 0.02, 0.05, "z", 12)  # coil pack

    def engine_oil(bm):
        # Both pieces sit on the +Y side, away from the spark plugs on the centerline, so the hotspot of the part
        # (the top of its box, centered) is clear of the plugs' (task 16.10; looks.MIN_PART_SEPARATION).
        loft.cylinder(bm, at(0.12, 0.12, 0.36), 0.036, 0.04, "z", 18)  # filler cap on the head cover
        loft.cylinder(bm, at(-0.02, 0.18, 0.3), 0.008, 0.12, "z", 8)  # dipstick on the block shoulder
        loft.cylinder(bm, at(-0.02, 0.18, 0.42), 0.02, 0.014, "z", 14)  # dipstick handle

    def oil_filter(bm):
        loft.cylinder(bm, at(0.08, -0.26, -0.16), 0.05, 0.13, "y", 24)
        loft.cylinder(bm, at(0.08, -0.205, -0.16), 0.056, 0.014, "y", 24)  # base plate

    def air_filter(bm):
        loft.box(bm, at(0.22, 0.36, 0.1), at(0.32, 0.22, 0.28))
        loft.cylinder(bm, at(0.43, 0.3, 0.1), 0.04, 0.12, "x", 16)  # intake duct

    def coolant(bm):
        loft.box(bm, at(-0.17, -0.38, 0.06), at(0.14, 0.12, 0.36))
        loft.cylinder(bm, at(-0.17, -0.38, 0.27), 0.03, 0.04, "z", 16)  # cap

    def battery(bm):
        loft.box(bm, at(-0.3, 0.36, -0.19), at(0.24, 0.17, 0.4))
        for side in (-1, 1):
            loft.cylinder(bm, at(-0.3 + side * 0.06, 0.36, 0.05), 0.014, 0.04, "z", 10)  # terminals

    return [
        ("detail-block", _bm(block), "metal-cast"),
        ("detail-hoses", _bm(hoses), "rubber"),
        ("detail-bracket", _bm(bracket), "trim-dark"),
        ("part-spark-plugs", _bm(spark_plugs), "plastic-black"),
        ("part-engine-oil", _bm(engine_oil), "paint"),
        ("part-oil-filter", _bm(oil_filter), "fluid-blue"),
        ("part-air-filter", _bm(air_filter), "trim-dark"),
        ("part-coolant", _bm(coolant), "fluid-cyan"),
        ("part-battery", _bm(battery), "plastic-gray"),
    ]


def _wheel_pieces(params, dimensions):
    tire_r, tire_w = dimensions["wheelRadius"], dimensions["wheelWidth"]
    rim_r, rim_w = params["rimRadius"], params["rimWidth"]
    disc_r, disc_t, pad_t = params["discRadius"], params["discThickness"], params["padThickness"]
    disc_y = 0.05  # inboard of the wheel center, toward +Y
    pad_angle = math.radians(35)  # measured from the top toward the front of the vehicle

    def around(radius, angle, y):
        return (radius * math.sin(angle), y, radius * math.cos(angle))

    def spun(bm, ring_points, segments, axial_offset=0.0):
        """Revolve a ``loft.ring`` cross-section (given as ``(axial, radius)``) around the wheel axis."""
        loft.revolve(bm, [(radius, axial) for axial, radius in ring_points], segments, axial_offset)

    def tire(bm):
        spun(bm, loft.ring(tire_w / 2 - TIRE_BEAD, tire_w / 2, rim_r - 0.015, tire_r, 0.02, 0.07), 56)

    def rim(bm):
        spun(bm, loft.ring(rim_w / 2, rim_w / 2, rim_r - 0.025, rim_r, 0.008, 0.008), 40)  # barrel
        loft.cylinder(bm, (0, -0.04, 0), 0.045, 0.06, "y", 20)  # hub
        for k in range(SPOKES):
            angle = 2 * math.pi * k / SPOKES
            loft.box(bm, around((0.045 + rim_r) / 2, angle, -0.035), (0.034, 0.018, rim_r - 0.045), angle)

    def disc(bm):
        spun(bm, loft.ring(disc_t / 2, disc_t / 2, 0.075, disc_r, 0.003, 0.003), 40, disc_y)
        loft.cylinder(bm, (0, disc_y, 0), 0.075, 0.03, "y", 20)  # hat
        loft.cylinder(bm, (0, 0.01, 0), 0.04, 0.08, "y", 20)  # axle stub joining the hub and the hat

    def caliper(bm):
        span = 0.13
        loft.box(bm, around(disc_r + 0.01, pad_angle, disc_y), (span, 0.07, 0.018), pad_angle)  # bridge
        loft.box(bm, around(0.11, pad_angle, disc_y + 0.03), (span, 0.014, 0.08), pad_angle)  # inboard plate

    def brake_pads(bm):
        for side in (-1, 1):
            y = disc_y + side * (disc_t / 2 + pad_t / 2 + 0.001)
            loft.box(bm, around(0.105, pad_angle, y), (0.09, pad_t, 0.05), pad_angle)

    return [
        ("part-tires", _bm(tire), "rubber"),
        ("detail-rim", _bm(rim), "metal-cast"),
        ("detail-disc", _bm(disc), "trim-dark"),
        ("detail-caliper", _bm(caliper), "paint"),
        ("part-brake-pads", _bm(brake_pads), "plastic-gray"),
    ]


def build(assembly, preset, collection):
    """Build ``assembly`` ("engine-bay" or "wheel-brake") from ``preset`` inside ``collection``."""
    if assembly not in naming.ASSEMBLY_PARTS:
        raise ValueError(f"unknown assembly '{assembly}' (known: {', '.join(sorted(naming.ASSEMBLY_PARTS))})")
    params = preset.assemblies[assembly]
    pieces = _engine_pieces(params) if assembly == "engine-bay" else _wheel_pieces(params, preset.dimensions)
    root = scene.new_object(collection, f"{naming.ASSEMBLY_PREFIX}{assembly}")
    root.empty_display_type = "PLAIN_AXES"
    for name, bm, role in pieces:
        obj = scene.mesh_object(collection, name, bm, role, root)
        if name in BEVELED:
            scene.soften(obj, 0.004)
