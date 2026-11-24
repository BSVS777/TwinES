"""Project grids onto a baked surface: glass panels, pocket cutters and trim decals that follow the body.

A grid is a list of rows of points; every point is cast along one direction ``d`` (pointing into the car)
and lands where the ray first meets the surface. Everything built from the hits shares that direction, so a
panel, the pocket cut for it and the decal beside it agree to the millimetre.
"""

import math

import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

FAR = 4.0  # distance from the grid plane to the ray origin, metres


class ProjectionError(RuntimeError):
    pass


class Surface:
    """A BVH over the base mesh of one object (the generator keeps every object at the identity transform)."""

    def __init__(self, obj):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        self.tree = BVHTree.FromBMesh(bm)
        bm.free()

    def project(self, grid, direction):
        """Cast every point of ``grid`` along ``direction`` from ``FAR`` away; return the hits and their normals."""
        d = Vector(direction).normalized()
        hits, normals = [], []
        for row in grid:
            hit_row, normal_row = [], []
            for point in row:
                location, normal, _index, _distance = self.tree.ray_cast(Vector(point) - d * FAR, d)
                if location is None:
                    raise ProjectionError(f"no surface under grid point {tuple(round(c, 3) for c in point)}")
                hit_row.append(location)
                normal_row.append(normal)
            hits.append(hit_row)
            normals.append(normal_row)
        return hits, normals


def rounded(v, corner):
    """0 at the ends of ``[0, 1]`` rising to 1 over ``corner`` (a quarter-circle), used to round panel corners."""
    edge = min(v, 1 - v)
    if edge >= corner:
        return 1.0
    return math.sqrt(max(0.0, 1 - (1 - edge / corner) ** 2))


def superellipse_grid(center, half, nu, nv, tilt=0.0, plane="x", exponent=4.0):
    """A rounded-rectangle grid in a plane, ``center`` and ``half`` given as ``(a, b)``.

    ``plane`` "x" lies across the car (a is Y, b is Z) and "y" along its side (a is X, b is Z). ``tilt`` raises
    the high-a end and lowers the low-a end by ``tilt`` metres (a swept-back lamp).
    """
    ca, cb = center
    ha, hb = half
    grid = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            s, t = 2 * i / nu - 1, 2 * j / nv - 1
            norm = (abs(s) ** exponent + abs(t) ** exponent) ** (1 / exponent)
            scale = max(abs(s), abs(t)) / norm if norm else 0.0
            a, b = ca + ha * s * scale, cb + hb * t * scale + tilt * s * scale
            row.append(Vector((0.0, a, b)) if plane == "x" else Vector((a, 0.0, b)))
        grid.append(row)
    return grid


def _quads(bm, verts, nu, nv, reverse=False):
    for j in range(nv):
        for i in range(nu):
            corners = [verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]]
            face = bm.faces.new(corners[::-1] if reverse else corners)
            face.smooth = True


def sheet(bm, hits, normals, direction, offset):
    """Add a one-sided sheet over ``hits`` moved ``offset`` metres along ``direction`` (negative lifts it out).

    The faces are wound to face against ``direction`` (outward), whatever order the grid was built in.
    """
    d = Vector(direction).normalized()
    verts = [[bm.verts.new(h + d * offset) for h in row] for row in hits]
    nv, nu = len(hits) - 1, len(hits[0]) - 1
    before = len(bm.faces)
    _quads(bm, verts, nu, nv)
    first = verts[0][0], verts[0][1], verts[1][1]
    facing = (first[1].co - first[0].co).cross(first[2].co - first[1].co).dot(d)
    if facing > 0:
        bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces][before:])
    return verts


def cutter(bm, hits, direction, above, below, material_index=0):
    """Add a closed slab around ``hits``: ``above`` metres out of the surface and ``below`` metres into it."""
    d = Vector(direction).normalized()
    top = [[bm.verts.new(h - d * above) for h in row] for row in hits]
    bottom = [[bm.verts.new(h + d * below) for h in row] for row in hits]
    nv, nu = len(hits) - 1, len(hits[0]) - 1
    before = len(bm.faces)
    _quads(bm, top, nu, nv)
    _quads(bm, bottom, nu, nv, reverse=True)
    for i in range(nu):
        bm.faces.new((top[0][i], top[0][i + 1], bottom[0][i + 1], bottom[0][i])).smooth = True
        bm.faces.new((top[nv][i + 1], top[nv][i], bottom[nv][i], bottom[nv][i + 1])).smooth = True
    for j in range(nv):
        bm.faces.new((top[j + 1][0], top[j][0], bottom[j][0], bottom[j + 1][0])).smooth = True
        bm.faces.new((top[j][nu], top[j + 1][nu], bottom[j + 1][nu], bottom[j][nu])).smooth = True
    new_faces = [f for f in bm.faces][before:]
    for face in new_faces:
        face.material_index = material_index
    bmesh.ops.recalc_face_normals(bm, faces=new_faces)
