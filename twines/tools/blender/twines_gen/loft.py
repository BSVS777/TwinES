"""Geometry helpers shared by the shell builders: smooth profile curves, lofted rings, boxes, cylinders.

Blender space: Z up, +X toward the front of the vehicle, Y lateral.
"""

import math

import bmesh
from mathutils import Matrix

ARC_SEGMENTS = 4


def curve(x, points):
    """Smoothstep interpolation through ``(x, value)`` control points sorted by ascending x; clamped outside."""
    if x <= points[0][0]:
        return points[0][1]
    for (x0, v0), (x1, v1) in zip(points, points[1:]):
        if x <= x1:
            t = (x - x0) / (x1 - x0)
            return v0 + (v1 - v0) * t * t * (3 - 2 * t)
    return points[-1][1]


def smooth(x, points):
    """Monotone cubic interpolation (Fritsch-Carlson) through ``(x, value)`` points sorted by ascending x.

    Unlike ``curve`` it has no flat spot at every control point, so a profile through few points reads as one
    flowing line (a hood, a roof) and never overshoots between them. Clamped outside the points.
    """
    if x <= points[0][0]:
        return points[0][1]
    if x >= points[-1][0]:
        return points[-1][1]
    h = [b[0] - a[0] for a, b in zip(points, points[1:])]
    delta = [(b[1] - a[1]) / w for (a, b), w in zip(zip(points, points[1:]), h)]
    slope = [delta[0]]
    for i in range(1, len(points) - 1):
        if delta[i - 1] * delta[i] <= 0:
            slope.append(0.0)
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            slope.append((w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]))
    slope.append(delta[-1])
    i = next(k for k in range(len(h)) if x <= points[k + 1][0])
    t = (x - points[i][0]) / h[i]
    t2, t3 = t * t, t * t * t
    return ((2 * t3 - 3 * t2 + 1) * points[i][1] + (t3 - 2 * t2 + t) * h[i] * slope[i]
            + (-2 * t3 + 3 * t2) * points[i + 1][1] + (t3 - t2) * h[i] * slope[i + 1])


def ring(hw_bottom, hw_top, z0, z1, r_bottom, r_top):
    """Closed rounded-trapezoid cross-section as (y, z) points, starting at the top-right corner."""
    half_height = (z1 - z0) / 2
    rt = min(r_top, hw_top, half_height)
    rb = min(r_bottom, hw_bottom, half_height)
    corners = (
        (hw_top - rt, z1 - rt, rt, 0),
        (rt - hw_top, z1 - rt, rt, 90),
        (rb - hw_bottom, z0 + rb, rb, 180),
        (hw_bottom - rb, z0 + rb, rb, 270),
    )
    return [
        (cy + r * math.cos(math.radians(start + 90 * k / ARC_SEGMENTS)),
         cz + r * math.sin(math.radians(start + 90 * k / ARC_SEGMENTS)))
        for cy, cz, r, start in corners
        for k in range(ARC_SEGMENTS + 1)
    ]


def body_ring(hw_bottom, hw_top, z0, z1, r_bottom, r_top, flank=(), crown=0.0):
    """``ring`` plus character: extra points up both flanks and a crowned top.

    ``flank`` is ``((t, dy), ...)`` with ``t`` rising from 0 (bottom of the flank) to 1 (top) and ``dy`` the
    outward offset in metres at that height. ``crown`` raises the upper half toward the centre line.
    """
    base = ring(hw_bottom, hw_top, z0, z1, r_bottom, r_top)
    per_corner = ARC_SEGMENTS + 1
    rb = min(r_bottom, hw_bottom, (z1 - z0) / 2)
    rt = min(r_top, hw_top, (z1 - z0) / 2)
    foot, shoulder = z0 + rb, z1 - rt

    def flank_point(t, dy, side):
        return side * (hw_bottom + (hw_top - hw_bottom) * t + dy), foot + (shoulder - foot) * t

    left = [flank_point(t, dy, -1) for t, dy in reversed(flank)]
    right = [flank_point(t, dy, 1) for t, dy in flank]
    points = base[:2 * per_corner] + left + base[2 * per_corner:] + right
    if not crown:
        return points
    mid = (z0 + z1) / 2
    return [
        (y, z + crown * max(0.0, (z - mid) / (z1 - mid)) * max(0.0, 1 - (y / hw_top) ** 2)) for y, z in points
    ]


def loft(bm, stations, face_class=None):
    """Bridge one ring per station into a closed solid.

    Each station is ``dict(x, hw_bottom, hw_top, z0, z1, r_bottom, r_top)`` ordered along X, optionally with
    ``flank`` and ``crown`` (see ``body_ring``). ``face_class(station_index, ring_edge_index)`` sets each
    side face's material index.
    """
    rings = [
        [
            bm.verts.new((s["x"], y, z))
            for y, z in body_ring(
                s["hw_bottom"], s["hw_top"], s["z0"], s["z1"], s["r_bottom"], s["r_top"],
                s.get("flank", ()), s.get("crown", 0.0),
            )
        ]
        for s in stations
    ]
    count = len(rings[0])
    for s, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(count):
            face = bm.faces.new((a[i], a[(i + 1) % count], b[(i + 1) % count], b[i]))
            face.smooth = True
            face.material_index = face_class(s, i) if face_class else 0
    for cap in (rings[0], rings[-1][::-1]):
        bm.faces.new(cap).smooth = True
        for i in range(count):
            bm.edges.get((cap[i], cap[(i + 1) % count])).smooth = False  # crisp edge around each end cap
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def extract(bm, material_index):
    """Copy the faces with ``material_index`` into a new bmesh (all set to material index 0)."""
    bm.verts.index_update()
    out = bmesh.new()
    copies = {}
    for face in bm.faces:
        if face.material_index != material_index:
            continue
        for v in face.verts:
            if v.index not in copies:
                copies[v.index] = out.verts.new(v.co)
        out.faces.new([copies[v.index] for v in face.verts]).smooth = True
    return out


def box(bm, center, size, angle_y=0.0):
    """An axis-aligned box of ``size`` at ``center``, turned by ``angle_y`` radians about the Y axis."""
    bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation(center) @ Matrix.Rotation(angle_y, 4, "Y") @ Matrix.Diagonal((*size, 1.0)),
    )


# Rotation that turns the default Z axis of a cone into the requested axis.
_AXIS_TURN = {"x": ("Y", 90), "y": ("X", 90), "z": ("Z", 0)}


def cylinder(bm, center, radius, depth, axis="z", segments=24):
    """A cylinder along ``axis`` ("x", "y" or "z")."""
    about, degrees = _AXIS_TURN[axis]
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments, radius1=radius, radius2=radius, depth=depth,
        matrix=Matrix.Translation(center) @ Matrix.Rotation(math.radians(degrees), 4, about),
    )


def cylinder_y(bm, center, radius, depth, segments=36):
    """A cylinder whose axis is the lateral Y axis."""
    cylinder(bm, center, radius, depth, "y", segments)


def revolve(bm, profile, segments=48, axial_offset=0.0):
    """Spin a closed ``(radius, axial)`` profile around the lateral Y axis into a smooth solid."""
    rings = []
    for k in range(segments):
        angle = 2 * math.pi * k / segments
        rings.append([bm.verts.new((r * math.sin(angle), a + axial_offset, r * math.cos(angle))) for r, a in profile])
    count = len(profile)
    for k, ring_a in enumerate(rings):
        ring_b = rings[(k + 1) % segments]
        for i in range(count):
            bm.faces.new((ring_a[i], ring_a[(i + 1) % count], ring_b[(i + 1) % count], ring_b[i])).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def append(dst, src):
    """Copy every face of ``src`` into ``dst`` (new vertices, smooth shading)."""
    src.verts.index_update()
    copies = [dst.verts.new(v.co) for v in src.verts]
    for face in src.faces:
        dst.faces.new([copies[v.index] for v in face.verts]).smooth = True
