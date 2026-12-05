"""Loads the recorded evidence of 2026-12-04 and the source notes, and computes every figure used in the documents.

Nothing in the generated documents is typed by hand when it can be derived here.
"""
from __future__ import annotations

import collections
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
EV = ROOT / "docs" / "qa" / "evidence" / "2026-12-04"
SRC = ROOT / "docs" / "qa" / "source"
SHOTS = ROOT / "docs" / "qa" / "evidence" / "usability" / "screenshots"


def _json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def _norm(p: str) -> str:
    return p.replace("\\", "/")


# --------------------------------------------------------------------------- vitest
def vitest():
    data = _json(EV / "01-vitest-results.json")
    layers = collections.OrderedDict((k, {"files": 0, "tests": 0}) for k in ("unit", "integration", "component"))
    areas = collections.OrderedDict()
    per_file = {}
    for t in data["testResults"]:
        rel = _norm(t["name"]).split("/twines/tests/")[1]
        parts = rel.split("/")
        layer = parts[0]
        n = len(t["assertionResults"])
        assert all(a["status"] == "passed" for a in t["assertionResults"]), rel
        layers[layer]["files"] += 1
        layers[layer]["tests"] += n
        area = "/".join(parts[:2]) if len(parts) > 2 else layer + " (raíz)"
        a = areas.setdefault(area, {"files": 0, "tests": 0})
        a["files"] += 1
        a["tests"] += n
        per_file[rel] = n
    txt = (EV / "01-vitest.txt").read_text(encoding="utf-8", errors="replace")
    dur = float(re.search(r"Duration\s+([\d.]+)s", txt).group(1))
    return {
        "files": len(data["testResults"]),
        "tests": data["numTotalTests"],
        "passed": data["numPassedTests"],
        "failed": data["numFailedTests"],
        "skipped": data["numPendingTests"],
        "suites": data["numTotalTestSuites"],
        "duration_s": dur,
        "layers": layers,
        "areas": areas,
        "per_file": per_file,
        "names": {_norm(t["name"]).split("/twines/")[1]: [(a["fullName"], a["status"], a["duration"]) for a in t["assertionResults"]]
                  for t in data["testResults"]},
    }


# --------------------------------------------------------------------------- coverage
def coverage():
    cov = _json(EV / "coverage" / "coverage-summary.json")
    total = cov["total"]
    groups = collections.OrderedDict()
    for key, v in cov.items():
        if key == "total":
            continue
        rel = _norm(key).split("/twines/")[1]
        if rel.startswith("src/"):
            parts = rel.split("/")
            g = "/".join(parts[:4]) if parts[1] == "components" else "/".join(parts[:2])
        else:
            g = "/".join(rel.split("/")[:2])
        acc = groups.setdefault(g, {m: [0, 0] for m in ("statements", "branches", "functions", "lines")})
        for m in acc:
            acc[m][0] += v[m]["covered"]
            acc[m][1] += v[m]["total"]
    return {"total": total, "groups": groups, "files": len(cov) - 1}


# --------------------------------------------------------------------------- playwright
def playwright():
    data = _json(EV / "05-playwright-results.json")
    per = collections.OrderedDict()
    names = []

    def walk(s, path):
        for sp in s.get("specs", []):
            for t in sp["tests"]:
                r = t["results"][-1]
                f = sp["file"]
                a = per.setdefault(f, {"tests": 0, "passed": 0, "ms": 0})
                a["tests"] += 1
                a["passed"] += 1 if t["status"] == "expected" else 0
                a["ms"] += r["duration"]
                names.append((f, sp["title"], t["status"], r["duration"]))
        for c in s.get("suites", []):
            walk(c, path + [c["title"]])

    for s in data["suites"]:
        walk(s, [])
    st = data["stats"]
    return {
        "per_file": collections.OrderedDict(sorted(per.items())),
        "names": names,
        "expected": st["expected"],
        "unexpected": st["unexpected"],
        "skipped": st["skipped"],
        "flaky": st["flaky"],
        "duration_s": st["duration"] / 1000.0,
        "start": st["startTime"],
        "total": sum(v["tests"] for v in per.values()),
        "passed": sum(v["passed"] for v in per.values()),
    }


# --------------------------------------------------------------------------- npm audit
def audit():
    data = _json(EV / "04-npm-audit.json")
    meta = data["metadata"]
    vulns = data["vulnerabilities"]
    lock = _json(ROOT / "twines" / "package-lock.json")
    pkgs = lock["packages"]
    dev_flag = {}
    for name, v in vulns.items():
        flags = []
        for node in v["nodes"]:
            e = pkgs.get(node, {})
            flags.append(bool(e.get("dev")))
        dev_flag[name] = all(flags) if flags else None
    return {"meta": meta, "vulns": vulns, "dev_only_in_lock": dev_flag}


# --------------------------------------------------------------------------- inventory
def inventory():
    """Parse the per-file rows of docs/qa/source/test-inventory.md."""
    text = (SRC / "test-inventory.md").read_text(encoding="utf-8")
    rows = []
    layer = None
    for line in text.splitlines():
        if line.startswith("## "):
            layer = line[3:].strip()
            continue
        m = re.match(r"\| `(tests/[^`]+)` \| (\d+) \|(.*)\|(.*)\| (\d{4}-\d{2}-\d{2}) \(`([0-9a-f]+)`\) \|", line)
        if m:
            rows.append({"path": m.group(1), "cases": int(m.group(2)), "ids": m.group(4).strip(),
                         "added": m.group(5), "commit": m.group(6), "layer": layer})
    return rows


def suites_by_date(rows):
    out = collections.OrderedDict()
    for r in sorted(rows, key=lambda r: r["added"]):
        d = out.setdefault(r["added"], {"files": 0, "cases": 0, "layers": collections.Counter()})
        d["files"] += 1
        d["cases"] += r["cases"]
        d["layers"][r["path"].split("/")[1]] += 1
    return out


def scenario_ids_by_module(rows):
    """Set of scenario ids with at least one automated test file, per module prefix."""
    ids = collections.defaultdict(set)
    for r in rows:
        for i in re.findall(r"\b(AUTH|VEH|HLT|MNT|VIEW|THEME|ASSET)-(\d+)", r["ids"]):
            ids[i[0]].add(i[1])
    return ids


# --------------------------------------------------------------------------- summary
def load_all():
    inv = inventory()
    return {
        "vitest": vitest(),
        "coverage": coverage(),
        "pw": playwright(),
        "audit": audit(),
        "inventory": inv,
        "by_date": suites_by_date(inv),
        "ids": scenario_ids_by_module(inv),
    }


if __name__ == "__main__":
    e = load_all()
    print(e["vitest"]["tests"], e["pw"]["total"], e["coverage"]["total"]["statements"]["pct"], len(e["inventory"]))
    print(e["audit"]["dev_only_in_lock"])
    for k, v in e["coverage"]["groups"].items():
        print(k, {m: f"{c}/{t}" for m, (c, t) in v.items()})
    for k, v in e["vitest"]["areas"].items():
        print(k, v)
