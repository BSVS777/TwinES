"""Lamps, grille, intake, bumper and sill trim, projected onto the baked body so they follow its curves."""

import bmesh

from . import surface

DECAL_LIFT = 0.004  # decals sit this far off the paint


def _add(bm, body_surface, grid, direction):
    hits, normals = body_surface.project(grid, direction)
    surface.sheet(bm, hits, normals, direction, -DECAL_LIFT)


def build(body_surface):
    """Return ``(trim_bmesh, lights_bmesh)``: dark trim decals and the lamp lenses."""
    trim, lights = bmesh.new(), bmesh.new()
    front, rear = (-1.0, 0.0, 0.0), (1.0, 0.0, 0.0)
    _add(trim, body_surface, surface.superellipse_grid((0.0, 0.50), (0.38, 0.05), 16, 4), front)  # grille
    _add(trim, body_surface, surface.superellipse_grid((0.0, 0.385), (0.46, 0.028), 20, 3), front)  # air intake
    _add(trim, body_surface, surface.superellipse_grid((0.0, 0.37), (0.55, 0.03), 20, 3), rear)  # rear bumper insert
    for side in (1, -1):
        _add(lights, body_surface, surface.superellipse_grid((side * 0.50, 0.565), (0.17, 0.035), 10, 3, side * 0.03), front)
        _add(lights, body_surface, surface.superellipse_grid((side * 0.52, 0.70), (0.19, 0.03), 10, 3, side * 0.025), rear)
        sill = surface.superellipse_grid((0.05, 0.235), (0.83, 0.032), 24, 2, plane="y")
        _add(trim, body_surface, sill, (0.0, -float(side), 0.0))
    return trim, lights
