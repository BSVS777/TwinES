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

- [x] T1 Freeze the app: run the full evidence suite, commit the pending root-redirect fix. Route: inline (state + 1 file).
- [x] T2 Map evidence: test inventory, defect harvest from fix commits, security review, usability heuristics. Route: delegated (4+ files).
- [x] T3 Write the Plan de Pruebas (.docx). Route: delegated writer.
- [x] T4 Write the Informe de Pruebas with annexes (.docx). Route: delegated writer (same writer as T3).
- [ ] T5 Render-check both documents, fix layout issues. Route: inline readback. Structural readback done (pandoc outline, widths, 26 defects, 20 cases, 8 images, deterministic parts); visual check in Word pending with the team (no renderer available).
- [x] T6 Build the submission zip and the defense notes. Route: inline.

## Acceptance criteria

- Every rubric section of both documents present, in rubric order, with cover and table of contents.
- Every number in the Informe traceable to a file under `docs/qa/evidence/` or a commit.
- Zip excludes node_modules, .env, *.db, .next, coverage caches.

## Progress and evidence

- 2026-12-04: evidence run in `docs/qa/evidence/2026-12-04/` (commit 93724f1): Vitest 99 files / 1556 tests passed; coverage stmts 99.57 %, branches 96.98 %, funcs 100 %, lines 99.63 %; ESLint 0; tsc 0; Playwright 103/103 passed (3.7 min); npm audit 5 vulnerabilities (1 critical cross-spawn, 3 high prisma/@prisma/config/effect, 1 low minimatch), all transitive except prisma.
- T1 done: root redirect fix committed 1682b68 on feat/visual-polish-3d-brand; docs work on branch docs/qa-deliverables. TDD: the test was written with the fix before this session; RED not observed here.
- Usability agent: first launch denied by the permission classifier (it asked the agent to read seed passwords from .env); relaunched with a fresh self-registered owner, technician screens out of scope.

## Next step

Team: open both .docx in Word, accept the field update (TOC), review the layout, export PDF if wanted, rebuild the zip, upload it. Optional: run the real-user sessions (SUS) and fill the results table.

- T2 done: source notes 34f58ae (inventory 108 files; 26 defects, 22 closed / 4 open; 12 security findings, 0 high) and usability 11f9871 (34 screenshots, 16 findings: 2 sev-3, 9 sev-2, 5 sev-1; 22 a11y indicators: 15 pass, 2 partial, 5 fail). Spot checks: DEF-03 matches 3cc4cd9 and its test; USA-05 confirmed on 07-vehicle-list-mobile.png.
- Tooling: no LibreOffice, no npm docx, Word COM automation denied by the permission classifier; documents generated with python-docx, TOC as a field updated on open.
- T3/T4 done 0fdbc14: Plan (25 tables) and Informe (102 tables, 8 figures, 26 defects, 20 test cases, 4 checklists); evaluation 10 Cumple / 3 No cumple / 3 Pendiente. Parent spot check: generator re-run exit 0, every docx part identical.
- T6 done: packager committed; entrega/TwinES-Grupo-QA.zip 9.2 MB, 480+ entries, no node_modules/.env/db/.next. Guide: docs/qa/deliverables/Guia-de-defensa.md.
- Leftover: dev.db holds the usability inspection owner accounts (usability-*@example.test, vehicles UBV-328, UYH-652); `npm run db:seed` keeps accounts, so remove them manually if unwanted.
