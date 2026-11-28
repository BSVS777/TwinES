"""JSON preset loader and validation. The same files are read by the Node manifest (Decision 11)."""

import json
from dataclasses import dataclass
from pathlib import Path

PRESETS_DIR = Path(__file__).resolve().parent.parent / "presets"
BODY_TYPES = ("sedan", "hatchback", "suv", "pickup")
SOURCE_KINDS = ("parametric", "kenney")
# The rear of the body: a closed trunk (sedan), a near-vertical tailgate (hatchback and SUV) or an open bed (pickup).
CARGO_FEATURES = ("trunk", "hatch", "bed")
# The open bed of a pickup, in metres: the height of its floor, the thickness of its side walls and of its tailgate.
BED = ("floorHeight", "wallThickness", "tailgateThickness")
DIMENSIONS = (
    "length", "width", "height", "wheelbase", "track", "frontOverhang", "rearOverhang",
    "groundClearance", "wheelRadius", "wheelWidth",
)
PROFILE = (
    "noseHeight", "hoodHeight", "beltline", "deckHeight", "tailHeight", "windshieldBaseX",
    "roofFrontX", "roofRearX", "rearWindowBaseX", "pillarBX", "tumblehome", "cornerRadius",
    "roofCornerRadius", "archClearance",
)


# Dimension parameters each assembly generator reads (assemblies are built from the reference preset).
ASSEMBLY_PARAMS = {
    "engine-bay": ("length", "width", "height"),
    "wheel-brake": ("rimRadius", "rimWidth", "discRadius", "discThickness", "padThickness"),
}


class PresetError(ValueError):
    pass


@dataclass(frozen=True)
class Preset:
    id: str
    body_type: str
    source_kind: str
    dimensions: dict
    profile: dict
    cargo: str
    placements: dict
    assemblies: dict
    bed: dict | None = None


def _numbers(data, keys, section):
    missing = [key for key in keys if not isinstance(data.get(key), (int, float))]
    if missing:
        raise PresetError(f"preset '{section}' is missing numeric keys: {', '.join(missing)}")
    return {key: float(data[key]) for key in keys}


def _vector(value, where):
    if not (isinstance(value, list) and len(value) == 3 and all(isinstance(c, (int, float)) for c in value)):
        raise PresetError(f"{where} must be a 3-vector of numbers")
    return tuple(float(c) for c in value)


def _placements(raw):
    result = {}
    for assembly, transforms in raw.items():
        result[assembly] = [
            {key: _vector(t.get(key), f"placements.{assembly}[{i}].{key}") for key in ("position", "rotation", "scale")}
            for i, t in enumerate(transforms)
        ]
    return result


def _assemblies(raw):
    return {assembly: _numbers(raw.get(assembly, {}), keys, f"assemblies.{assembly}") for assembly, keys in ASSEMBLY_PARAMS.items()}


def parse(data) -> Preset:
    if data.get("bodyType") not in BODY_TYPES:
        raise PresetError(f"bodyType must be one of {BODY_TYPES}")
    source_kind = data.get("source", {}).get("kind")
    if source_kind not in SOURCE_KINDS:
        raise PresetError(f"source.kind must be one of {SOURCE_KINDS}")
    if data.get("cargo") not in CARGO_FEATURES:
        raise PresetError(f"cargo must be one of {CARGO_FEATURES}")
    bed = _numbers(data.get("bed", {}), BED, "bed") if data["cargo"] == "bed" else None
    if bed is None and "bed" in data:
        raise PresetError("only a preset with cargo 'bed' may declare a 'bed' section")
    return Preset(
        id=data["id"],
        body_type=data["bodyType"],
        source_kind=source_kind,
        dimensions=_numbers(data.get("dimensions", {}), DIMENSIONS, "dimensions"),
        profile=_numbers(data.get("profile", {}), PROFILE, "profile"),
        cargo=data["cargo"],
        placements=_placements(data.get("placements", {})),
        assemblies=_assemblies(data.get("assemblies", {})),
        bed=bed,
    )


def available_ids():
    return sorted(path.stem for path in PRESETS_DIR.glob("*.json"))


def load(preset_id: str) -> Preset:
    path = PRESETS_DIR / f"{preset_id}.json"
    if not path.is_file():
        raise PresetError(f"no preset '{preset_id}' in {PRESETS_DIR} (available: {', '.join(available_ids())})")
    preset = parse(json.loads(path.read_text(encoding="utf-8")))
    if preset.id != preset_id:
        raise PresetError(f"preset id '{preset.id}' does not equal its file name '{preset_id}'")
    return preset
