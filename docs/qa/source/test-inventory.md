# Test inventory

Scope: every test file under `twines/tests/` as of 2026-12-04 (repository HEAD `93724f1`; `home-page.test.tsx` was an uncommitted file when this inventory started and was committed as `1682b68` on 2026-12-04). Source of scenario mapping: `docs/testing/traceability.md`. Nothing here was executed; counts are static.

## Method

- Case count: static count of `it(`, `it.each(`, `it.skip(`/`it.only(` call sites in Vitest files, and `test(` call sites in Playwright files, excluding `test.describe`, `test.beforeEach` and other hooks. Command used per file: `grep -E "^\s*(it|test)(\.[a-zA-Z]+)?\("` filtered to drop `test.(beforeEach|afterEach|describe|beforeAll|afterAll|use|setTimeout|slow)`.
- A parametrized call (`it.each([...])`) counts as ONE here but expands to several tests at run time, and a Playwright `test(` inside a loop also runs several times. Therefore static counts are lower than the runner totals. Runner totals recorded in `openspec/changes/visual-polish-3d-brand/tasks.md` (Phase 16 evidence, 2026-11-28): `npm test` 98 files / 1,554 tests, `npm run test:e2e` 103 passed (three consecutive runs). The runner totals of the current run are unknown at the time of writing (an evidence run was in progress).
- Scenario IDs per file: extracted from the `it`/`test`/`describe` title lines of the file (titles begin with the scenario ID by project convention), then completed with 4 IDs whose titles are built with `%s` or multi-line forms (`HLT-06`, `THEME-26`, `THEME-27`, `ASSET-14`). `docs/testing/traceability.md` remains the authoritative matrix. Files with no ID are infrastructure/polish tasks not tied to a scenario (see traceability.md, "Checks that are not tied to a scenario ID").
- Date added: `git log --diff-filter=A --format="%ad %h" --date=short -- <path>` (author date, first commit that added the path; the short hash is that commit). Repository history: 136 commits from 2026-11-19 to 2026-11-28 plus 2 on 2026-12-04, one author account. `home-page.test.tsx` is dated 2026-12-04 (`1682b68`).
- "Asset/seed checks" are not a separate directory: they are the files under `tests/unit/vehicle-assets/`, `tests/unit/seed/` and `tests/integration/seed.test.ts`. They are listed inside their layer and totalled separately below.

## Totals per layer (static case count)

| Layer | Files | Cases (static) |
|-------|------:|---------------:|
| Unit (Vitest, node) | 62 | 746 |
| Integration (Vitest, SQLite) | 3 | 52 |
| Component (Vitest, jsdom, Testing Library) | 34 | 355 |
| End-to-end (Playwright, Chromium) | 9 | 87 |
| **All layers** | **108** | **1240** |
| of which asset/seed checks (`unit/vehicle-assets`, `unit/seed`, `integration/seed`) | 16 | 232 |

Non-test support files under `twines/tests/` (not counted): `component/vehicle-health/fixtures.ts`, `match-media.ts`, `r3f-doubles.tsx`; `e2e/support/{accounts,app,test,viewer}.ts` and `prepare-database.mjs`; `integration/helpers.ts`; `setup/integration-db.ts`, `setup/jest-dom.ts`; `support/{asset-fixtures,contract-repository,css-tokens,glb-fixtures,manifest-integrity}.ts`; `unit/application/auth/fakes.ts`, `unit/application/vehicles/fakes.ts`.

## Execution configuration

- Vitest projects (`twines/vitest.config.ts:9-41`): `unit` (node, `tests/unit/**/*.test.ts`), `integration` (node, `tests/integration/**/*.test.ts`, SQLite `file:./test-integration.db`, no file parallelism), `component` (jsdom, `tests/component/**/*.test.tsx`, setup `tests/setup/jest-dom.ts`).
- Playwright (`twines/playwright.config.ts`): `testDir tests/e2e`, one worker, Chromium project with `devices["Desktop Chrome"]` (default viewport 1280x720), runs the production build (`next build` + `next start -p 3200`) on a fresh `e2e.db`, retries 1 only on CI.
- Coverage (`twines/vitest.config.ts:42-59`): provider `v8`; measured include list: `src/domain/**`, `src/application/**`, `src/components/vehicle-health/assets/**/*.ts`, `src/components/vehicle-health/drill-down/**/*.ts`, `src/components/brand/theme/theme-preference.ts`, `scripts/assets/**/*.ts`. **Thresholds: lines 80, functions 80, branches 80, statements 80** (enforced). Last recorded coverage (tasks.md Phase 16, 2026-11-28): 99.57% statements, 96.98% branches, 100% functions, 99.63% lines (measured on a run of 1,556 tests). Current coverage: unknown (not run for this document).

## Unit (Vitest, node)

| Path (under `twines/`) | Cases | Covers | Scenario IDs | First added |
|------|------:|--------|--------------|-------------|
| `tests/unit/application/auth/sign-in.test.ts` | 31 | Sign-in use case: session creation, generic failure, dummy-hash timing, lockout and expiry, 72-byte limit, current user, sign-out. | AUTH-07, AUTH-08, AUTH-10, AUTH-11, AUTH-12 | 2026-11-19 (`cfa56ee`) |
| `tests/unit/application/auth/sign-up-with-session.test.ts` | 6 | Sign-up starts a session directly, clearing a pre-existing throttle. | AUTH-01 | 2026-11-20 (`936f6e2`) |
| `tests/unit/application/auth/sign-up.test.ts` | 14 | Sign-up use case: validation, duplicate email, hash storage, role fixed to owner. | AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06 | 2026-11-19 (`1315f88`) |
| `tests/unit/application/errors.test.ts` | 5 | Application error classes and their carried data. | none (not tied to a scenario) | 2026-11-19 (`554c50f`) |
| `tests/unit/application/technician/find-vehicle-by-plate.test.ts` | 8 | Plate lookup: technician only, normalization, not found. | AUTH-15, VEH-14, VEH-15 | 2026-11-20 (`e724561`) |
| `tests/unit/application/technician/record-service.test.ts` | 20 | Record a service: technician only, mileage rollback, atomic baseline, next maintenance recomputed. | AUTH-15, MNT-08, VEH-09, VEH-16 | 2026-11-20 (`e724561`) |
| `tests/unit/application/validation/vehicle.test.ts` | 47 | Zod schemas for vehicle, baseline, service and plate search (bounds, formats, injection-like input). | VEH-01, VEH-03, VEH-04, VEH-06, VEH-07 | 2026-11-20 (`ba6f9a9`) |
| `tests/unit/application/vehicles/delete-vehicle.test.ts` | 5 | Delete: owner only, ownership isolation (404), technician refused. | VEH-10, VEH-13, VEH-17 | 2026-11-20 (`b139ed1`) |
| `tests/unit/application/vehicles/get-vehicle-health.test.ts` | 8 | Vehicle health composition, owner isolation, technician read access. | HLT-09, HLT-10, MNT-08, VEH-12, VEH-14 | 2026-11-20 (`3aa1af9`) |
| `tests/unit/application/vehicles/list-vehicles.test.ts` | 3 | Lists only the signed-in owner's vehicles. | VEH-08, VEH-11 | 2026-11-20 (`19c4ede`) |
| `tests/unit/application/vehicles/register-vehicle.test.ts` | 10 | Register: validation, duplicate plate, default baselines, technician refused. | VEH-01, VEH-02, VEH-03, VEH-04, VEH-05, VEH-17 | 2026-11-20 (`ea329ac`) |
| `tests/unit/application/vehicles/set-baseline.test.ts` | 9 | Set a part baseline: validation, mileage ceiling, ownership, role. | VEH-06, VEH-07, VEH-13 | 2026-11-20 (`e818fa9`) |
| `tests/unit/application/vehicles/update-vehicle.test.ts` | 16 | Edit vehicle: odometer rollback protection, duplicate plate, ownership, role. | VEH-02, VEH-03, VEH-09, VEH-13, VEH-17 | 2026-11-20 (`b0f4ca6`) |
| `tests/unit/brand/design-tokens.test.ts` | 30 | Design tokens in globals.css: two layers, light/dark palettes, contrast ratios (AA), accent vs status hues, 3D mirror equality. | THEME-02, THEME-04, THEME-24, THEME-26, THEME-27, THEME-28, THEME-29, THEME-30, THEME-31 | 2026-11-23 (`bfc1899`) |
| `tests/unit/brand/no-color-literals.test.ts` | 8 | No hard-coded color literals outside tokens (scan of sources). | THEME-01 | 2026-11-23 (`9a7fefd`) |
| `tests/unit/brand/site-icon.test.ts` | 4 | icon.svg structure and small-size simplification. | THEME-35 | 2026-11-23 (`05a7014`) |
| `tests/unit/brand/status-swatch-ring.test.ts` | 5 | Every status swatch in CSS is drawn with the ring, contrast of the ring token. | THEME-30 | 2026-11-23 (`9a7fefd`) |
| `tests/unit/brand/theme-boot-script.test.ts` | 9 | Head boot script run against fake browser objects (stored value, OS scheme, blocked storage). | THEME-10, THEME-12, THEME-17, THEME-18, THEME-21, THEME-22 | 2026-11-23 (`c54d03d`) |
| `tests/unit/brand/theme-preference.test.ts` | 3 | Stored theme preference key and resolveTheme rules. | none (not tied to a scenario) | 2026-11-23 (`c54d03d`) |
| `tests/unit/components/forms/submit-json.test.ts` | 5 | submitJson helper: methods, 4xx field errors, network failure message. | none (not tied to a scenario) | 2026-11-19 (`7a76d39`) |
| `tests/unit/components/part-rows.test.ts` | 5 | buildPartRows: merges health and dues per part, remaining text. | VIEW-02 | 2026-11-20 (`8e24ef0`) |
| `tests/unit/components/scene-look.test.ts` | 12 | Theme-dependent 3D scene numbers (ghost opacity, lighting). | VIEW-22, VIEW-24 | 2026-11-28 (`cae87a0`) |
| `tests/unit/components/status-colors-3d.test.ts` | 11 | 3D hotspot status colors match the --status CSS variables; selected-part glow; scene tokens equal the CSS tokens per theme. | THEME-03, VIEW-02, VIEW-05 | 2026-11-20 (`b7d8713`) |
| `tests/unit/components/vehicle-health-models.test.ts` | 9 | Primitive model per body type. | VIEW-03 | 2026-11-20 (`9cafce4`) |
| `tests/unit/components/viewer-focus-ring.test.ts` | 3 | Viewer controls draw a focus ring with the focus token. | THEME-20, THEME-28 | 2026-11-28 (`6c75e7b`) |
| `tests/unit/domain/maintenance/schedule.test.ts` | 23 | Due mileage/date calculation and next-maintenance grouping. | MNT-01, MNT-02, MNT-03, MNT-04, MNT-05, MNT-06, MNT-07, MNT-08 | 2026-11-19 (`05045fc`) |
| `tests/unit/domain/part-health/catalog.test.ts` | 3 | Eight-part maintenance catalog. | HLT-01 | 2026-11-19 (`2d6805f`) |
| `tests/unit/domain/part-health/rule-based-estimator.test.ts` | 12 | Rule-based health estimator (usage ratios, clamping, injectable estimator). | HLT-02, HLT-03, HLT-04, HLT-05, HLT-07, HLT-08, HLT-10 | 2026-11-19 (`81ebb6f`) |
| `tests/unit/domain/part-health/status.test.ts` | 3 | Ratio to status thresholds and worst-status aggregation. | HLT-06, HLT-09 | 2026-11-19 (`2d6805f`) |
| `tests/unit/domain/shared/calendar-date.test.ts` | 13 | Calendar date parsing, validity and day arithmetic. | none (not tied to a scenario) | 2026-11-19 (`16c7ab9`) |
| `tests/unit/drill-down/fade.test.ts` | 11 | Shell fade stepping independent of frame rate. | VIEW-17, VIEW-18, VIEW-22 | 2026-11-28 (`bfc70cb`) |
| `tests/unit/drill-down/focus-machine.test.ts` | 20 | Drill-down focus state machine (overview, focusing, focused, exiting). | VIEW-04, VIEW-07, VIEW-17, VIEW-18, VIEW-20, VIEW-23, VIEW-24, VIEW-28, VIEW-29, VIEW-41 | 2026-11-28 (`bfc70cb`) |
| `tests/unit/drill-down/system-status.test.ts` | 20 | System attention status, selected-part marker and announcement text. | VIEW-30, VIEW-31, VIEW-32, VIEW-33, VIEW-34, VIEW-35, VIEW-36, VIEW-37, VIEW-38, VIEW-39, VIEW-40, VIEW-42 | 2026-11-28 (`bfc70cb`) |
| `tests/unit/infrastructure/auth/bcrypt-hasher.test.ts` | 4 | bcrypt hasher: salted hash, verify, cost 12. | AUTH-05 | 2026-11-19 (`3a3eece`) |
| `tests/unit/infrastructure/auth/clock.test.ts` | 6 | SystemClock: Costa Rica date, TWINES_FIXED_TODAY honored only in development/test. | none (not tied to a scenario) | 2026-11-19 (`60cc873`) |
| `tests/unit/infrastructure/auth/real-adapters.test.ts` | 2 | Auth use cases with the real hasher and token adapters end to end. | none (not tied to a scenario) | 2026-11-19 (`cfa56ee`) |
| `tests/unit/infrastructure/auth/session-cookie.test.ts` | 9 | Session cookie name, flags (HttpOnly, SameSite=Lax, Secure in production, 7 days), reading without consuming the body. | AUTH-09 | 2026-11-19 (`b56e49f`) |
| `tests/unit/infrastructure/auth/session-token.test.ts` | 4 | 32-byte random token, SHA-256 hex hash. | none (not tied to a scenario) | 2026-11-19 (`60cc873`) |
| `tests/unit/infrastructure/container.test.ts` | 2 | Composition root wires every port. | none (not tied to a scenario) | 2026-11-19 (`b56e49f`) |
| `tests/unit/infrastructure/http/auth-handlers.test.ts` | 20 | Auth HTTP handlers: status codes, cookie, origin check, role ignored, no hash leak. | AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-06, AUTH-07, AUTH-08, AUTH-09, AUTH-10, AUTH-12 | 2026-11-19 (`3356ed0`) |
| `tests/unit/infrastructure/http/handle.test.ts` | 12 | Error to HTTP mapping (400/401/403/404/409/429/500) with no leak on 500. | none (not tied to a scenario) | 2026-11-19 (`baf0e25`) |
| `tests/unit/infrastructure/http/origin-check.test.ts` | 12 | CSRF origin check, APP_ORIGIN handling, safe methods. | none (not tied to a scenario) | 2026-11-19 (`baf0e25`) |
| `tests/unit/infrastructure/http/technician-handlers.test.ts` | 25 | Technician HTTP handlers: roles, validation, ignored body keys, 401/403. | AUTH-14, AUTH-15, VEH-09, VEH-14, VEH-15, VEH-16, VEH-17 | 2026-11-20 (`9bc73a0`) |
| `tests/unit/infrastructure/http/vehicle-handlers.test.ts` | 30 | Vehicle HTTP handlers: auth, origin, validation, ownership 404, technician 403. | AUTH-14, VEH-01, VEH-02, VEH-03, VEH-04, VEH-06, VEH-07, VEH-08, VEH-09, VEH-10, VEH-12, VEH-13, VEH-17 | 2026-11-20 (`e1a0f32`) |
| `tests/unit/next-config.test.ts` | 1 | next.config enables authInterrupts for real 403 pages. | AUTH-15 | 2026-11-20 (`46f204a`) |
| `tests/unit/proxy.test.ts` | 4 | Proxy redirects cookie-less page requests to sign-in; matcher scope. | AUTH-13 | 2026-11-19 (`bbd5922`) |
| `tests/unit/sanity.test.ts` | 3 | Test-runner sanity (app name and page title helpers). | none (not tied to a scenario) | 2026-11-19 (`fe174ad`) |
| `tests/unit/seed/seed-data.test.ts` | 14 | Seed data: baselines measured back from today land on each status. [asset/seed] | none (not tied to a scenario) | 2026-11-20 (`5a7a2e8`) |
| `tests/unit/seed/seed-passwords.test.ts` | 7 | Seed password env vars: required, length 8..72 bytes, never echoed. [asset/seed] | none (not tied to a scenario) | 2026-11-20 (`5a7a2e8`) |
| `tests/unit/vehicle-assets/asset-check.test.ts` | 3 | assets:check CLI output and exit codes. [asset/seed] | ASSET-39, ASSET-40 | 2026-11-23 (`f438451`) |
| `tests/unit/vehicle-assets/asset-contract.test.ts` | 62 | GLB asset contract: node names, budgets, provenance, .gitignore rule, part separation. [asset/seed] | ASSET-06, ASSET-19, ASSET-20, ASSET-21, ASSET-22, ASSET-23, ASSET-24, ASSET-25, ASSET-26, ASSET-27, ASSET-28, ASSET-29, ASSET-30, ASSET-31, ASSET-32, ASSET-33, ASSET-34, ASSET-35, ASSET-37, ASSET-39, ASSET-40, ASSET-41 | 2026-11-23 (`f438451`) |
| `tests/unit/vehicle-assets/focus-view.test.ts` | 9 | Camera direction for focusing a system. [asset/seed] | VIEW-20 | 2026-11-28 (`3c36267`) |
| `tests/unit/vehicle-assets/load-vehicle-assets.test.ts` | 8 | Asset loader: meshopt decoder only, no Draco/remote decoder. [asset/seed] | ASSET-15, ASSET-16, ASSET-38 | 2026-11-24 (`dfea13c`) |
| `tests/unit/vehicle-assets/manifest-integrity.test.ts` | 35 | Manifest integrity: shells, assemblies, parts, anchors, hotspot separation. [asset/seed] | ASSET-01, ASSET-02, ASSET-03, ASSET-04, ASSET-05, ASSET-06, ASSET-24, ASSET-28, ASSET-35 | 2026-11-23 (`a85ffb6`) |
| `tests/unit/vehicle-assets/optimize.test.ts` | 8 | GLB optimizer: keeps named nodes, meshopt only, reports bytes. [asset/seed] | none (not tied to a scenario) | 2026-11-24 (`532bbc6`) |
| `tests/unit/vehicle-assets/overview-framing.test.ts` | 9 | Whole shell stays inside the stage at every angle for all eight shells. [asset/seed] | none (not tied to a scenario) | 2026-11-28 (`5a1eb6f`) |
| `tests/unit/vehicle-assets/part-interaction.test.ts` | 12 | Which parts are interactive per state; mesh to part mapping. [asset/seed] | VIEW-10, VIEW-22, VIEW-41 | 2026-11-28 (`9867268`) |
| `tests/unit/vehicle-assets/presets.test.ts` | 9 | Eight Blender shell presets: ids, body types, cargo features. [asset/seed] | ASSET-01, ASSET-19, ASSET-20, ASSET-35 | 2026-11-21 (`fa08662`) |
| `tests/unit/vehicle-assets/resolve-shell.test.ts` | 14 | Shell resolution by make/model/body type with generic fallback. [asset/seed] | ASSET-08, ASSET-09, ASSET-10, ASSET-11, ASSET-12, ASSET-13, ASSET-14, ASSET-18 | 2026-11-23 (`a85ffb6`) |
| `tests/unit/vehicle-assets/scene-layout.test.ts` | 18 | Hotspot positions from assembly placement and part anchors; which system owns a part; loose parts. [asset/seed] | ASSET-07, VIEW-10, VIEW-19 | 2026-11-23 (`a85ffb6`) |
| `tests/unit/vehicle-assets/shell-box.test.ts` | 4 | Measured bounding box of a loaded shell. [asset/seed] | none (not tied to a scenario) | 2026-11-28 (`5a1eb6f`) |
| `tests/unit/vehicle-assets/shell-fade.test.ts` | 9 | Shell material fade/restore rules. [asset/seed] | VIEW-17, VIEW-22 | 2026-11-28 (`9867268`) |

Layer total: 62 files, 746 cases (static).

## Integration (Vitest, SQLite)

| Path (under `twines/`) | Cases | Covers | Scenario IDs | First added |
|------|------:|--------|--------------|-------------|
| `tests/integration/identity-repositories.test.ts` | 16 | Prisma user, session and login-throttle repositories against SQLite (incl. atomic failure counting). | none (not tied to a scenario) | 2026-11-19 (`119e3ff`) |
| `tests/integration/seed.test.ts` | 11 | Seed against SQLite: accounts, vehicles, hashed passwords, idempotence, statuses relative to today. [asset/seed] | none (not tied to a scenario) | 2026-11-20 (`5a7a2e8`) |
| `tests/integration/vehicle-repository.test.ts` | 25 | Prisma vehicle repository: CRUD, baselines, conditional mileage write, race behavior. | VEH-09 | 2026-11-19 (`b345f00`) |

Layer total: 3 files, 52 cases (static).

## Component (Vitest, jsdom, Testing Library)

| Path (under `twines/`) | Cases | Covers | Scenario IDs | First added |
|------|------:|--------|--------------|-------------|
| `tests/component/auth/sign-out-button.test.tsx` | 2 | Sign-out button posts to the sign-out endpoint and returns to sign-in; stays put on failure. | AUTH-12 | 2026-11-19 (`bbd5922`) |
| `tests/component/brand/logo-placement.test.tsx` | 4 | Where the logo appears (shell header, auth pages) and its accessible name. | THEME-32, THEME-34 | 2026-11-23 (`890bd13`) |
| `tests/component/brand/logo.test.tsx` | 11 | Logo SVG: wordmark spacing, view box, small-size simplification, currentColor. | THEME-33, THEME-34 | 2026-11-23 (`890bd13`) |
| `tests/component/brand/status-swatch-text.test.tsx` | 2 | A status swatch is never the only signal: its status text sits beside it. | THEME-30 | 2026-11-23 (`9a7fefd`) |
| `tests/component/brand/theme-sync.test.tsx` | 12 | ThemeSync applies the stored/OS theme to the document and follows OS changes. | THEME-09, THEME-10, THEME-11, THEME-12, THEME-14, THEME-15, THEME-18 | 2026-11-23 (`c54d03d`) |
| `tests/component/brand/theme-toggle.test.tsx` | 11 | System/Light/Dark toggle: roles, keyboard arrows, persistence of a manual choice. | THEME-13, THEME-14, THEME-15, THEME-16, THEME-17, THEME-18, THEME-20 | 2026-11-23 (`cda8ea9`) |
| `tests/component/brand/use-resolved-theme.test.tsx` | 6 | useResolvedTheme hook reads and observes data-theme and hands the resolved theme to the 3D scene. | THEME-08 | 2026-11-23 (`c54d03d`) |
| `tests/component/forbidden.test.tsx` | 2 | 403 page: access denied under a main landmark, with a way back for either role. | AUTH-15 | 2026-11-20 (`46f204a`) |
| `tests/component/forms/baseline-form.test.tsx` | 6 | Per-part service baseline form: validation messages and submit. | VEH-06, VEH-07 | 2026-11-20 (`54a9926`) |
| `tests/component/forms/sign-in-form.test.tsx` | 6 | Sign-in form: generic error, lockout (429) message, successful redirect. | AUTH-07, AUTH-08, AUTH-10 | 2026-11-19 (`7a76d39`) |
| `tests/component/forms/sign-up-form.test.tsx` | 6 | Sign-up form: field errors (duplicate email, weak password, invalid email) and success. | AUTH-01, AUTH-02, AUTH-03, AUTH-04 | 2026-11-19 (`7a76d39`) |
| `tests/component/forms/vehicle-form.test.tsx` | 12 | Vehicle registration/edit form: per-field validation, mileage rollback message, submit. | VEH-01, VEH-02, VEH-03, VEH-04, VEH-09 | 2026-11-20 (`11d0b64`) |
| `tests/component/pages/home-page.test.tsx` | 2 | Root page `/` redirects: a visitor without a session to /sign-in, a signed-in user to /vehicles (regression test for the unstyled root placeholder). | none (not tied to a scenario) | 2026-12-04 (`1682b68`) |
| `tests/component/pages/role-pages.test.tsx` | 6 | Role-restricted pages answer forbidden() for the wrong role (owner on technician pages and vice versa). | AUTH-15, VEH-17 | 2026-11-20 (`46f204a`) |
| `tests/component/technician/plate-search-form.test.tsx` | 9 | Technician plate search form: normalization, not-found and validation messages. | VEH-14, VEH-15 | 2026-11-20 (`554e2fc`) |
| `tests/component/vehicle-health/camera-rig.test.tsx` | 28 | Camera rig: overview framing, refit on resize, focus fly-to, reduced motion, dolly limits. | VIEW-04, VIEW-07, VIEW-17, VIEW-18, VIEW-20, VIEW-24, VIEW-29 | 2026-11-24 (`2da8af2`) |
| `tests/component/vehicle-health/diagram-2d.test.tsx` | 6 | 2D diagram fallback: eight clickable/keyboard-operable zones with status colors. | VIEW-05, VIEW-06 | 2026-11-20 (`ab67f29`) |
| `tests/component/vehicle-health/glb-vehicle.test.tsx` | 40 | GLB shell rendering: fade, no raycast on faded shell, theme-aware ghost opacity, status tint. | THEME-08, VIEW-10, VIEW-11, VIEW-12, VIEW-17, VIEW-18, VIEW-22, VIEW-23, VIEW-24, VIEW-41 | 2026-11-24 (`dfea13c`) |
| `tests/component/vehicle-health/health-summary.test.tsx` | 2 | Summary shows vehicle details, overall status, next maintenance, generic-intervals notice and overdue flag. | VIEW-01 | 2026-11-20 (`8e24ef0`) |
| `tests/component/vehicle-health/model-error-boundary.test.tsx` | 4 | Error boundary falls back to the primitive model when a GLB fails. | VIEW-13 | 2026-11-24 (`dfea13c`) |
| `tests/component/vehicle-health/part-detail-panel.test.tsx` | 16 | Part detail panel: name, status text, usage, remaining km/days, due date, technician service action. | VEH-09, VEH-16, VIEW-04, VIEW-08, VIEW-09 | 2026-11-20 (`ab67f29`) |
| `tests/component/vehicle-health/part-list.test.tsx` | 7 | Part list: 8 parts in catalog order, status text plus swatch, remaining km/days, overdue flag, aria-pressed selection. | VIEW-02, VIEW-05 | 2026-11-20 (`8e24ef0`) |
| `tests/component/vehicle-health/prefers-reduced-motion.test.tsx` | 5 | usePrefersReducedMotion hook reacts to the media query. | VIEW-07 | 2026-11-20 (`b7d8713`) |
| `tests/component/vehicle-health/scene-lighting.test.tsx` | 7 | Scene lighting built from lightformers; no remote environment (no third-party requests). | ASSET-38 | 2026-11-24 (`dfea13c`) |
| `tests/component/vehicle-health/status-colors.test.tsx` | 2 | Text on each status color meets WCAG AA (4.5:1); four distinct status colors. | VIEW-02 | 2026-11-20 (`8e24ef0`) |
| `tests/component/vehicle-health/use-service-recorder.test.tsx` | 6 | Hook that posts a technician service record and refreshes the health data. | VEH-09, VEH-16 | 2026-11-20 (`48fa044`) |
| `tests/component/vehicle-health/use-vehicle-assets.test.tsx` | 8 | Hook that loads shell/assembly assets and reports errors as data. | ASSET-15, ASSET-16, VIEW-13, VIEW-14 | 2026-11-24 (`dfea13c`) |
| `tests/component/vehicle-health/vehicle-3d-drill-down.test.tsx` | 53 | 3D viewer drill-down: system hotspots, focus/exit, Escape, back control, fade, announcements, attention indicator, keyboard names. | ASSET-07, VIEW-10, VIEW-12, VIEW-15, VIEW-17, VIEW-18, VIEW-19, VIEW-20, VIEW-21, VIEW-23, VIEW-24, VIEW-25, VIEW-26, VIEW-27, VIEW-28, VIEW-29, VIEW-30, VIEW-31, VIEW-32, VIEW-33, VIEW-34, VIEW-35, VIEW-36, VIEW-37, VIEW-38, VIEW-39, VIEW-40, VIEW-41, VIEW-42 | 2026-11-28 (`3c36267`) |
| `tests/component/vehicle-health/vehicle-3d.test.tsx` | 33 | 3D viewer overview: model by body type, hotspots, selection, rotation pause, reduced motion, aria-busy. | ASSET-15, ASSET-16, ASSET-18, THEME-08, VIEW-03, VIEW-04, VIEW-05, VIEW-07, VIEW-10, VIEW-13, VIEW-14, VIEW-15, VIEW-44 | 2026-11-20 (`698fbbf`) |
| `tests/component/vehicle-health/vehicle-health-view.test.tsx` | 18 | Health view composition: summary, list, panel, next maintenance, 3D/2D switch. | VIEW-01, VIEW-02, VIEW-03, VIEW-05, VIEW-06, VIEW-08, VIEW-09, VIEW-11, VIEW-12, VIEW-43 | 2026-11-20 (`ae06e9d`) |
| `tests/component/vehicle-health/vehicle-health-with-model.test.tsx` | 8 | Health view wired to the 3D model, with the 2D fallback when WebGL is unavailable. | ASSET-17, VEH-09, VEH-16, VIEW-03, VIEW-04, VIEW-05, VIEW-06, VIEW-07, VIEW-09 | 2026-11-20 (`698fbbf`) |
| `tests/component/vehicle-health/web-gl-support.test.tsx` | 6 | WebGL support detection. | VIEW-06 | 2026-11-20 (`ab67f29`) |
| `tests/component/vehicles/delete-vehicle-button.test.tsx` | 6 | Two-step delete confirmation for a vehicle. | VEH-10 | 2026-11-20 (`b328936`) |
| `tests/component/vehicles/vehicle-list.test.tsx` | 3 | Owner's vehicle list and the owners-only notice. | VEH-08, VEH-11 | 2026-11-20 (`b328936`) |

Layer total: 34 files, 355 cases (static).

## End-to-end (Playwright, Chromium)

| Path (under `twines/`) | Cases | Covers | Scenario IDs | First added |
|------|------:|--------|--------------|-------------|
| `tests/e2e/api-security.spec.ts` | 6 | HTTP-level security: 401 anonymous, 403 wrong role, 404 other owner's vehicle, CSRF origin check, cookie flags. | AUTH-09, AUTH-14, AUTH-15, VEH-12, VEH-13, VEH-17 | 2026-11-20 (`4df762f`) |
| `tests/e2e/auth.spec.ts` | 6 | Sign-up, sign-in, generic failure message, lockout, sign-out invalidation, redirect of anonymous visitors. | AUTH-01, AUTH-07, AUTH-08, AUTH-10, AUTH-12, AUTH-13 | 2026-11-20 (`4df762f`) |
| `tests/e2e/brand.spec.ts` | 7 | Logo placement/name/color, site icon served and simplified at small sizes, self-hosted font. | THEME-32, THEME-33, THEME-34, THEME-35, THEME-36, THEME-37 | 2026-11-23 (`890bd13`) |
| `tests/e2e/drill-down.spec.ts` | 20 | Engine-bay/wheels drill-down in the real browser: pills, back, Escape, fade, keyboard order, live region. | ASSET-11, VIEW-05, VIEW-17, VIEW-19, VIEW-20, VIEW-21, VIEW-23, VIEW-24, VIEW-25, VIEW-28, VIEW-30, VIEW-31, VIEW-33, VIEW-34, VIEW-35, VIEW-36, VIEW-37, VIEW-39, VIEW-42 | 2026-11-28 (`f878ce1`) |
| `tests/e2e/health-view.spec.ts` | 15 | Health page in the browser: 3D model, rotation, selection, 2D fallback, reduced motion, GLB fallbacks, own-origin assets. | ASSET-15, ASSET-16, ASSET-17, ASSET-38, VIEW-01, VIEW-02, VIEW-03, VIEW-04, VIEW-05, VIEW-06, VIEW-07, VIEW-13, VIEW-14, VIEW-15, VIEW-16, VIEW-44 | 2026-11-20 (`406a6a7`) |
| `tests/e2e/technician.spec.ts` | 5 | Technician flow: plate search, recording a serviced part, status update. | VEH-14, VEH-15, VEH-16, VIEW-08, VIEW-09 | 2026-11-20 (`406a6a7`) |
| `tests/e2e/theme.spec.ts` | 18 | Light/dark/system themes: tokens, OS changes, persistence, no flash, contrast, 2D diagram colors. | THEME-05, THEME-06, THEME-07, THEME-09, THEME-10, THEME-11, THEME-13, THEME-14, THEME-15, THEME-16, THEME-17, THEME-18, THEME-19, THEME-20, THEME-21, THEME-22, THEME-23, THEME-25 | 2026-11-23 (`98b0e87`) |
| `tests/e2e/vehicle-shells.spec.ts` | 2 | Each seeded vehicle gets the expected 3D shell. | ASSET-10, ASSET-11, VIEW-03, VIEW-31, VIEW-34 | 2026-11-28 (`29d2d7a`) |
| `tests/e2e/vehicles.spec.ts` | 8 | Owner vehicle CRUD: register, validation, mileage rollback, list, delete. | VEH-01, VEH-02, VEH-03, VEH-04, VEH-08, VEH-09, VEH-10, VEH-11 | 2026-11-20 (`406a6a7`) |

Layer total: 9 files, 87 cases (static).

## Suites built per date (first-added dates of test files)

| Date | Files added | Cases (static) | Layers |
|------|------------:|---------------:|--------|
| 2026-11-19 | 25 | 242 | component 3, integration 2, unit 20 |
| 2026-11-20 | 42 | 438 | component 18, e2e 5, integration 1, unit 18 |
| 2026-11-21 | 1 | 9 | unit 1 |
| 2026-11-23 | 19 | 262 | component 6, e2e 2, unit 11 |
| 2026-11-24 | 7 | 103 | component 5, unit 2 |
| 2026-11-28 | 13 | 184 | component 1, e2e 2, unit 10 |
| 2026-12-04 | 1 | 2 | component 1 |

## Scenarios without an automated test

Source: `docs/testing/traceability.md` (status line, coverage matrix, Notes). The matrix lists 172 scenarios (AUTH 15, VEH 17, HLT 10, MNT 8, VIEW 44, THEME 37, ASSET 41). Matrix column totals counted from the matrix rows: Unit 136, Integration 1, Component 90, E2E 85, Manual 11.

- **Manual-only, no automated test (1):** `ASSET-36` Regeneration satisfies the contract. Needs Blender 5.2.x, so it is the manual check `M-10` in `docs/testing/manual-tests.md`.
- **Scenarios with neither automated test nor manual check (GAP):** none, per traceability.md.
- **Automated test exists but no browser (E2E) test, by design:** the part-health and maintenance rules (HLT-01..HLT-10, MNT-01..MNT-08) are proven at the unit layer; AUTH-02..AUTH-06, AUTH-11, VEH-05, VEH-06, VEH-07 are proven below the browser (traceability.md Notes). AUTH-11 (lockout expiry) needs 15 minutes of clock time, so only a controlled-clock unit test proves it.
- **Scenarios that also need a human look (automated + manual, 10):** VIEW-03, VIEW-04, VIEW-05, VIEW-06, VIEW-07, VIEW-22 (M-1 to M-7), THEME-05, THEME-06, THEME-07, THEME-08 (M-11). The 3D appearance, motion and real-mouse click-through cannot be judged by an assertion.
- **Manual checks outside the matrix columns:** M-2 (slow rotation, precondition of VIEW-04), M-8 (fade, transparency sorting and camera look; references VIEW-20 and VIEW-24, whose Manual column in the matrix is `-`), M-9 (sign-off screenshot procedure) and M-12 (shells in both themes and fit in the stage; tasks 16.9, 16.11, 16.12). Per `manual-tests.md`, the manual checks were written but their execution record (date, browser, pass/fail) is not in the file: execution status unknown. The archive report of the MVP states M-1 to M-6 were not executed during verify (2026-11-20).
- **Task-based usability sessions** (`manual-tests.md`, last section): four tasks defined, no recorded results: unknown.
- **Not in the coverage thresholds by design:** UI and adapters (`src/infrastructure`, `src/app`, `src/components` except the listed pure modules, and the `three/` scene files) are covered by component and e2e tests instead of the 80% gate (`vitest.config.ts` comment).
