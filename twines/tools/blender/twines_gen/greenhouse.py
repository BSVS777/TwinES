"""Greenhouse glass: panels that follow the roof, pillars and beltline, sunk into a pocket of the paint.

Each panel is a grid cast onto the baked body, so it takes the exact shape of the surface under it. The same
grid becomes a slab that the shell subtracts from its paint, leaving a pocket; the glass sheet sits
``GLASS_RECESS`` metres below the paint surface, inside that pocket.
"""

import bmesh
from mathutils import Vector

from . import loft, surface

GLASS_RECESS = 0.014
POCKET_DEPTH = 0.035
POCKET_LIFT = 0.03
BELT_ABOVE = 0.02  # side glass starts this far above the beltline
SIDE_ROOF_MARGIN = 0.10  # side glass stops this far below the roof height
SIDE_PILLAR_MARGIN = 0.075  # and this far below the A and C pillar line
SIDE_MIN_HEIGHT = 0.14  # a side window stops where it would be shorter than this
SIDE_REAR_MARGIN = 0.12  # and this far in front of the cabin's rear end, where the cabin side turns into its back wall
PILLAR_B_GAP = 0.055  # half the B pillar plus a seam
CORNER_SHRINK = 0.035  # how much the end columns of a side window shrink, rounding its corners
SCREEN_PILLAR = 0.105  # windshield and rear window stay this far inside the cabin half width
STEEP_RUN = 0.5  # a rear window over a shorter run than this (hatchback, SUV, cab) shrinks its margins with it
SIDE_COLUMNS, SIDE_ROWS = 14, 4
SCREEN_COLUMNS, SCREEN_ROWS = 18, 8


def _side_windows(cabin_top, d, p):
    """Return ``(spans, top, floor)``: the front and rear window x spans, the glass top height and floor."""
    floor = p["beltline"] + BELT_ABOVE
    cap = d["height"] - SIDE_ROOF_MARGIN

    def top(x):
        return min(cap, loft.smooth(x, cabin_top) - SIDE_PILLAR_MARGIN)

    low, high = p["rearWindowBaseX"], p["windshieldBaseX"]
    xs = [low + (high - low) * i / 400 for i in range(401)]
    valid = [x for x in xs if top(x) - floor >= SIDE_MIN_HEIGHT and x >= low + SIDE_REAR_MARGIN]
    front = [x for x in valid if x >= p["pillarBX"] + PILLAR_B_GAP]
    rear = [x for x in valid if x <= p["pillarBX"] - PILLAR_B_GAP]
    # A short cab (a single-cab pickup) has no window behind its B pillar.
    return [(max(side), min(side)) for side in (front, rear) if side], top, floor


def _side_grid(span, top, floor):
    x_high, x_low = span
    corner = min(0.5, 0.07 / (x_high - x_low))
    grid = []
    for j in range(SIDE_ROWS + 1):
        row = []
        for i in range(SIDE_COLUMNS + 1):
            u = i / SIDE_COLUMNS
            x = x_high + (x_low - x_high) * u
            shrink = CORNER_SHRINK * (1 - surface.rounded(u, corner))
            z = floor + shrink + (top(x) - floor - 2 * shrink) * j / SIDE_ROWS
            row.append(Vector((x, 0.0, z)))
        grid.append(row)
    return grid


def _screen_grid(x_start, x_end, half_width):
    grid = []
    for j in range(SCREEN_ROWS + 1):
        v = j / SCREEN_ROWS
        x = x_start + (x_end - x_start) * v
        width = half_width(x) * (0.8 + 0.2 * surface.rounded(v, 0.15))
        grid.append([Vector((x, width * (2 * i / SCREEN_COLUMNS - 1), 0.0)) for i in range(SCREEN_COLUMNS + 1)])
    return grid


def build(body_surface, cabin_top, cabin_width, d, p, pocket_index=1):
    """Return ``(glass_bmesh, cutter_bmesh)`` for the windshield, the rear window and the four side windows.

    The pocket faces carry ``pocket_index`` so the shell can tell them from paint after the boolean cut.
    """
    spans, top, floor = _side_windows(cabin_top, d, p)

    def half_width(x):
        return loft.curve(x, cabin_width) - SCREEN_PILLAR

    rear_run = p["roofRearX"] - p["rearWindowBaseX"]
    rear_low, rear_high = (0.22, 0.05) if rear_run >= STEEP_RUN else (rear_run * 0.3, rear_run * 0.08)
    panels = [
        (_screen_grid(p["windshieldBaseX"] - 0.18, p["roofFrontX"] + 0.05, half_width), (0.0, 0.0, -1.0)),
        (_screen_grid(p["rearWindowBaseX"] + rear_low, p["roofRearX"] - rear_high, half_width), (0.0, 0.0, -1.0)),
    ]
    for side in (1, -1):
        panels += [(_side_grid(span, top, floor), (0.0, -float(side), 0.0)) for span in spans]
    glass, cutters = bmesh.new(), bmesh.new()
    for grid, direction in panels:
        hits, normals = body_surface.project(grid, direction)
        surface.sheet(glass, hits, normals, direction, GLASS_RECESS)
        surface.cutter(cutters, hits, direction, POCKET_LIFT, POCKET_DEPTH, material_index=pocket_index)
    return glass, cutters
