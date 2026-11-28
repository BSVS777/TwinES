"""Lamps, grille, intake, bumper and sill trim, projected onto the baked body so they follow its curves."""

import bmesh

from . import surface

DECAL_LIFT = 0.004  # decals sit this far off the paint
# The decal heights below were laid out on a sedan with this nose, tail and ground clearance; a taller nose or tail
# raises them (the bumper pieces by half as much) and a higher ride raises the sills.
REFERENCE_NOSE, REFERENCE_TAIL, REFERENCE_CLEARANCE = 0.74, 0.84, 0.15


def _add(bm, body_surface, grid, direction):
    hits, normals = body_surface.project(grid, direction)
    surface.sheet(bm, hits, normals, direction, -DECAL_LIFT)


def build(body_surface, preset):
    """Return ``(trim_bmesh, lights_bmesh)``: dark trim decals and the lamp lenses, placed for ``preset``'s heights."""
    trim, lights = bmesh.new(), bmesh.new()
    front, rear = (-1.0, 0.0, 0.0), (1.0, 0.0, 0.0)
    nose = preset.profile["noseHeight"] - REFERENCE_NOSE
    tail = preset.profile["tailHeight"] - REFERENCE_TAIL
    ride = preset.dimensions["groundClearance"] - REFERENCE_CLEARANCE
    _add(trim, body_surface, surface.superellipse_grid((0.0, 0.50 + nose), (0.38, 0.05), 16, 4), front)  # grille
    _add(trim, body_surface, surface.superellipse_grid((0.0, 0.385 + nose / 2), (0.46, 0.028), 20, 3), front)  # air intake
    _add(trim, body_surface, surface.superellipse_grid((0.0, 0.37 + tail / 2), (0.55, 0.03), 20, 3), rear)  # rear bumper insert
    for side in (1, -1):
        _add(lights, body_surface, surface.superellipse_grid((side * 0.50, 0.565 + nose), (0.17, 0.035), 10, 3, side * 0.03), front)
        _add(lights, body_surface, surface.superellipse_grid((side * 0.52, 0.70 + tail), (0.19, 0.03), 10, 3, side * 0.025), rear)
        sill = surface.superellipse_grid((0.05, 0.235 + ride), (0.83, 0.032), 24, 2, plane="y")
        _add(trim, body_surface, sill, (0.0, -float(side), 0.0))
    return trim, lights
