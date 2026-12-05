"""Regenerates the Plan de Pruebas and the Informe de Pruebas of TwinES.

Run from the repository root:  python docs/qa/build/build_docs.py
Deterministic: same inputs give the same documents (core properties are fixed, no timestamps are written).
"""
from __future__ import annotations

import datetime as _dt
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import evidence  # noqa: E402
import plan  # noqa: E402
import report  # noqa: E402
from common import GROUP, PROJECT  # noqa: E402

OUT = HERE.parent / "deliverables"
FIXED_DATE = _dt.datetime(2026, 12, 4, 23, 0, 0)


def _props(doc, title: str) -> None:
    cp = doc.core_properties
    cp.title = title
    cp.subject = "Pruebas de Software (ISW-622)"
    cp.author = GROUP
    cp.last_modified_by = GROUP
    cp.keywords = "TwinES, QA, plan de pruebas, informe de pruebas"
    cp.comments = ""
    cp.created = FIXED_DATE
    cp.modified = FIXED_DATE
    cp.revision = 1


def check_defects_against_source() -> None:
    """The Spanish defect records must agree with the summary table of docs/qa/source/defects.md."""
    from data_defects import DEFECTS

    text = (evidence.SRC / "defects.md").read_text(encoding="utf-8")
    rows = re.findall(r"^\| (DEF-\d+) \| .* \| (Mayor|Menor|Cosmética|Crítica) \| (Alta|Media|Baja) \| (Cerrado|Abierto) \| ([^|]+) \|$", text, re.M)
    assert len(rows) == 26 == len(DEFECTS), (len(rows), len(DEFECTS))
    for (code, sev, pri, status, fix), d in zip(rows, DEFECTS):
        assert d["code"] == code, code
        assert (d["severity"], d["priority"], d["status"]) == (sev, pri, status), code
        src_fix = fix.strip().replace("none", "ninguno")
        assert d["fix_hash"] == src_fix, (code, d["fix_hash"], src_fix)


def main() -> int:
    ev = evidence.load_all()
    # Sanity checks against the figures fixed by the brief.
    assert ev["vitest"]["files"] == 99 and ev["vitest"]["tests"] == 1556 and ev["vitest"]["failed"] == 0
    assert ev["pw"]["total"] == 103 and ev["pw"]["passed"] == 103
    assert ev["coverage"]["total"]["statements"]["pct"] == 99.57
    assert ev["audit"]["meta"]["vulnerabilities"]["total"] == 5
    check_defects_against_source()

    OUT.mkdir(parents=True, exist_ok=True)
    p = plan.build(ev)
    _props(p.d, "Plan de Pruebas — TwinES")
    p.d.save(OUT / "Plan-de-Pruebas-TwinES.docx")
    r = report.build(ev)
    _props(r.d, "Informe de Pruebas — TwinES")
    r.d.save(OUT / "Informe-de-Pruebas-TwinES.docx")
    print(f"Plan: {p.table_no} tablas, {p.figure_no} figuras")
    print(f"Informe: {r.table_no} tablas, {r.figure_no} figuras")
    return 0


if __name__ == "__main__":
    sys.exit(main())
