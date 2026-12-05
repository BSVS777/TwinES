# QA deliverables (ISW-622 course project)

## Objective

Produce the academic deliverables required by `PROYECTO QA.pdf` for the TwinES MVP: the Plan de Pruebas, the Informe de Pruebas with its annexes (defect and test-case templates, checklists), the test evidence, and the submission package.

## Problem and why

The app and its automated suites exist, but none of the graded documents do. Delivery and defense: Saturday 2026-12-05.

## Scope

- In: Plan de Pruebas (.docx), Informe de Pruebas (.docx) with annexes, evidence folder, submission zip, defense notes.
- Out: new app features. Only the already-finished root redirect fix is committed.

## Constraints and decisions

- Documents in neutral professional Spanish (course language), generated as .docx so they ship inside the submission zip.
- Team: Josué David Solís Gamboa (coordinator, test lead), Bernal Santiago Vargas Solís (developer, automation engineer). Andrés Joseph Jiménez Leandro is the course professor (PDF header), shown on the cover as professor, not as a member.
- Calendar 2026-11-15 to 2026-12-04 as planned windows. Execution records use only real dates: git history (2026-11-19 to 2026-11-28) and today's full run (2026-12-04). No invented results.
- Usability: heuristic evaluation and task-session protocol; user-session metrics only if the team runs real sessions.
- TDD: Strict TDD enabled at session level; applies to code changes only (none planned). Runner: Vitest (`npm test`), Playwright (`npm run test:e2e`).
- Delivery strategy: ask-on-risk; documents are generated binary/docs, not authored code lines.

## Planned calendar (Plan de Pruebas 4.5)

| Window | Phase | Lead | Grounding |
|--------|-------|------|-----------|
| 2026-11-15 to 11-16 | Planning: brief review, scope, test plan draft | Josué David | plan |
| 2026-11-17 to 11-18 | Environment and tooling (Vitest, Testing Library, Playwright, SQLite test DB), high-level test design | Bernal | plan |
| 2026-11-19 | Static review of specs and design (OpenSpec) | both | commit 471f29c |
| 2026-11-19 to 11-21 | Cycle 1: unit and integration (domain, application, repositories) | Bernal | git dates |
| 2026-11-20 to 11-24 | Cycle 2: component and functional E2E (auth, vehicles, technician, health view, API security) | Bernal / Josué David | git dates |
| 2026-11-23 to 11-28 | Cycle 3: 3D view, theme, assets; feature freeze 11-28 | both | git dates |
| 2026-11-29 to 12-02 | Cycle 4: exploratory, usability, security review | Josué David | planned window |
| 2026-12-03 to 12-04 | Final regression, closure, report | both | run 2026-12-04 |

## Tasks

- [ ] T1 Freeze the app: run the full evidence suite, commit the pending root-redirect fix. Route: inline (state + 1 file).
- [ ] T2 Map evidence: test inventory, defect harvest from fix commits, security review, usability heuristics. Route: delegated (4+ files).
- [ ] T3 Write the Plan de Pruebas (.docx). Route: delegated writer.
- [ ] T4 Write the Informe de Pruebas with annexes (.docx). Route: delegated writer (same writer as T3).
- [ ] T5 Render-check both documents, fix layout issues. Route: inline readback.
- [ ] T6 Build the submission zip and the defense notes. Route: inline.

## Acceptance criteria

- Every rubric section of both documents present, in rubric order, with cover and table of contents.
- Every number in the Informe traceable to a file under `docs/qa/evidence/` or a commit.
- Zip excludes node_modules, .env, *.db, .next, coverage caches.

## Progress and evidence

- 2026-12-04: evidence run started into `docs/qa/evidence/2026-12-04/`.

## Next step

T1 commit after the evidence run passes; T2 mapping in parallel.
