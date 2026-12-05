"""Build the course submission zip.

Usage (from the repository root):  python docs/qa/build/package_submission.py

Layout of entrega/TwinES-Grupo-QA.zip:
  01-Plan-de-Pruebas-TwinES.docx
  02-Informe-de-Pruebas-TwinES.docx
  03-Evidencias/   test run of 2026-12-04 (incl. the Playwright HTML report), usability screenshots, source notes
  04-Codigo-fuente/ the tracked files of the committed HEAD (git archive), so no node_modules, .env,
                    databases or build output can slip in
"""

from __future__ import annotations

import io
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT_DIR = ROOT / "entrega"
OUT = OUT_DIR / "TwinES-Grupo-QA.zip"
DELIVERABLES = ROOT / "docs" / "qa" / "deliverables"
EVIDENCE = ROOT / "docs" / "qa" / "evidence"
SOURCE_NOTES = ROOT / "docs" / "qa" / "source"

# Paths of the source tree shipped with the documents.
SOURCE_PATHS = ["README.md", "twines", "openspec", "docs/testing", "docs/qa"]
# Never shipped, even if tracked by mistake.
FORBIDDEN_PARTS = {"node_modules", ".next", ".env", "dev.db", "e2e.db", "test-results"}


def add_tree(zf: zipfile.ZipFile, folder: Path, prefix: str) -> int:
    count = 0
    for path in sorted(folder.rglob("*")):
        if path.is_file() and not (set(path.relative_to(ROOT).parts) & FORBIDDEN_PARTS):
            zf.write(path, f"{prefix}/{path.relative_to(folder).as_posix()}")
            count += 1
    return count


def add_git_archive(zf: zipfile.ZipFile, prefix: str) -> int:
    tar_bytes = subprocess.run(
        ["git", "archive", "--format=tar", "HEAD", "--", *SOURCE_PATHS],
        cwd=ROOT, check=True, capture_output=True,
    ).stdout
    count = 0
    with tarfile.open(fileobj=io.BytesIO(tar_bytes)) as tar:
        for member in tar.getmembers():
            if not member.isfile():
                continue
            if set(Path(member.name).parts) & FORBIDDEN_PARTS:
                raise SystemExit(f"refusing to ship {member.name}")
            data = tar.extractfile(member).read()
            zf.writestr(f"{prefix}/{member.name}", data)
            count += 1
    return count


def main() -> int:
    plan = DELIVERABLES / "Plan-de-Pruebas-TwinES.docx"
    report = DELIVERABLES / "Informe-de-Pruebas-TwinES.docx"
    for required in (plan, report, EVIDENCE / "2026-12-04" / "playwright-report" / "index.html"):
        if not required.is_file():
            raise SystemExit(f"missing {required}")

    OUT_DIR.mkdir(exist_ok=True)
    with zipfile.ZipFile(OUT, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        zf.write(plan, "01-Plan-de-Pruebas-TwinES.docx")
        zf.write(report, "02-Informe-de-Pruebas-TwinES.docx")
        evidence = add_tree(zf, EVIDENCE, "03-Evidencias")
        notes = add_tree(zf, SOURCE_NOTES, "03-Evidencias/notas-fuente")
        source = add_git_archive(zf, "04-Codigo-fuente")

    size_mb = OUT.stat().st_size / 1_048_576
    print(f"{OUT} ({size_mb:.1f} MB): 2 documents, {evidence} evidence files, "
          f"{notes} source notes, {source} source files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
