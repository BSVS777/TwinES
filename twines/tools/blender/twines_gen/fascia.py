"""Lamps, grille, intake, bumper, sill trim and door handles, projected onto the baked body so they follow its curves."""

import bmesh

from . import surface

DECAL_LIFT = 0.004  # decals sit this far off the paint
# The decal heights below were laid out on a sedan with this nose, tail and ground clearance; a taller nose or tail
# raises them (the bumper pieces by half as much) and a higher ride raises the sills.
REFERENCE_NOSE, REFERENCE_TAIL, REFERENCE_CLEARANCE = 0.74, 0.84, 0.15
HANDLE_HALF = (0.075, 0.012)  # half length and half height of a door handle
FRONT_HANDLE, REAR_HANDLE = 0.42, -0.38  # where the handles sit relative to the B pillar, metres along x
REAR_DOOR_MARGIN = 0.25  # a rear handle needs this much body between it and the back of the cabin, or there is no rear door
HANDLE_BELOW_BELT = 0.1


def _add(bm, body_surface, grid, direction):
    hits, normals = body_surface.project(grid, direction)
    surface.sheet(bm, hits, normals, direction, -DECAL_LIFT)


def _handle_xs(profile):
    """The door handles' x positions: one per door; a short cab has no rear door."""
    xs = [profile["pillarBX"] + FRONT_HANDLE]
    if profile["pillarBX"] + REAR_HANDLE >= profile["rearWindowBaseX"] + REAR_DOOR_MARGIN:
        xs.append(profile["pillarBX"] + REAR_HANDLE)
    return xs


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
        for x in _handle_xs(preset.profile):
            handle = surface.superellipse_grid((x, preset.profile["beltline"] - HANDLE_BELOW_BELT), HANDLE_HALF, 10, 2, plane="y")
            _add(trim, body_surface, handle, (0.0, -float(side), 0.0))
    return trim, lights
