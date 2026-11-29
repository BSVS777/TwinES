# TwinES

TwinES gives each vehicle a "digital twin": an owner registers a vehicle, sees the status of its eight main parts (green, yellow, orange, red) on a rotating 3D model or a 2D diagram, and gets the next recommended maintenance. Technicians look a vehicle up by plate and record serviced parts.

This repository holds the TwinES MVP. It is intentionally partial: AI predictions, guided repairs and the parts catalog are future work. Maintenance intervals are generic estimates, not manufacturer data.

## Stack

- TypeScript, Next.js 16 (App Router) and React 19
- Prisma 7 with SQLite (better-sqlite3 adapter)
- three.js with react-three-fiber (and drei) for the 3D view, and an accessible 2D fallback
- Blender (Python) for the vehicle shells and the engine-bay and wheel assemblies, glTF Transform for the optimized GLB files the app serves
- Vitest and React Testing Library for unit, integration and component tests
- Playwright (Chromium) for end-to-end tests

## Prerequisites

- Node.js 20.9 or later (the project is developed on Node 24) and npm
- For the end-to-end tests, a Chromium build for Playwright: `npx playwright install chromium` (once)

## Setup

All commands run from the `twines/` folder.

```bash
cd twines
npm ci
```

Create `twines/.env` (it is git-ignored) with:

```bash
# SQLite file for development
DATABASE_URL="file:./dev.db"
# Passwords of the demo accounts created by the seed: 8 characters or more, at most 72 bytes.
# Choose your own; no password is stored in the repository.
SEED_TECH_PASSWORD="<technician password>"
SEED_OWNER_PASSWORD="<owner password>"
# Optional: the public origin of the app when it runs behind a TLS-terminating proxy.
# Mutating requests must come from this origin (CSRF defense). Defaults to the request origin.
APP_ORIGIN="http://localhost:3000"
```

Create the database, load the demo data and start the app:

```bash
npm run db:migrate   # creates dev.db and applies the migrations
npm run db:seed      # demo accounts and vehicles; safe to run again
npm run dev          # http://localhost:3000
```

The seed measures every service baseline back from today, so each status (green, yellow, orange, red and an overdue next maintenance) is on show whatever day you run it. Running it again rebuilds the demo vehicles and keeps the accounts.

## Demo accounts

Passwords are the ones you set in `.env`.

| Email | Role | Notes |
|-------|------|-------|
| `owner.one@twines.test` | owner | Five vehicles: `TWN-GRN` (sedan, all green), `TWN-YLW` (hatchback, yellow), `TWN-ORG` (SUV, orange), `TWN-RED` (pickup, red) and `TWN-OVR` (sedan, battery overdue) |
| `owner.two@twines.test` | owner | One vehicle, `TWN-OTH`, to try the ownership isolation |
| `tech@twines.test` | technician | Searches any vehicle by plate and marks parts as serviced; lands on `/technician` |

New owners can also sign up from the sign-in page. Technician accounts are never self-service.

## Scripts and tests

| Command | What it does |
|---------|--------------|
| `npm test` | Vitest: unit, integration (SQLite) and component tests |
| `npm run test:coverage` | The same with coverage; `src/domain` and `src/application` must stay above the 80% thresholds |
| `npm run test:e2e` | Playwright end-to-end suite (see below) |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |
| `npm run build` | Production build |
| `npm run assets:optimize` | Turns the raw Blender exports in `tools/blender/out/` into the compressed GLB files in `public/models/` (all of them, or the ids given after `--`) |
| `npm run assets:check` | The 3D asset contract check: node names, triangle and size budgets, extensions, names, provenance and manifest measures of every GLB in `public/models/`. It also runs inside `npm test` |

The end-to-end suite builds the app, starts it with `next start` on port 3200 (set `E2E_PORT` to use another) and a dedicated `e2e.db` that is deleted, migrated and seeded on every run with random passwords that exist only for that run. It never touches `dev.db`. If a server is already listening on the port the run stops instead of reusing it.

Every scenario of the specifications is mapped to its tests in [docs/testing/traceability.md](docs/testing/traceability.md). The checks that need a human (3D appearance, motion, WebGL off) are in [docs/testing/manual-tests.md](docs/testing/manual-tests.md).

## Theme

The app has a light and a dark theme. The toggle in the page header offers **System** (follow the operating system, the default), **Light** and **Dark**; it works with the keyboard (arrow keys inside the group) and a manual choice is kept in this browser only (`localStorage` key `twines.theme`): it is never sent to the server or stored in the database. A small script in the page head applies the theme before the first paint, so there is no flash. The colors are design tokens in `twines/src/app/globals.css`; the 3D scene reads the same values through the mirror in `twines/src/components/brand/theme/scene-tokens.ts`, which a unit test checks against the CSS. The font (Manrope) is self-hosted.

## 3D vehicle assets

Each seeded body type has a stylized 3D shell, one specific to a make and model (Toyota Corolla, Honda Fit, Hyundai Tucson, Toyota Hilux) and one generic, and two system assemblies (engine bay, wheel with brake) that the shells share. Entering a system fades the shell and flies the camera to it. If a model cannot be loaded, or WebGL is off, the app shows the primitive model or the 2D diagram.

| Step | What | Where |
|------|------|-------|
| 1. Describe | One JSON preset per shell: dimensions, profile, cargo (`trunk`, `hatch`, `bed`) and where the assemblies sit | `twines/tools/blender/presets/<id>.json` |
| 2. Generate | A Blender script builds the shell and the assemblies and exports raw GLB files; it fails on a wrong node name or a broken look rule | `twines/tools/blender/` (see its README) |
| 3. Optimize | meshopt compression and quantization; `npm run assets:optimize` | `twines/public/models/<id>.glb` and `provenance.json` |
| 4. Check | `npm run assets:check` (also part of `npm test`) | budgets: a shell at most 100,000 triangles and 2.5 MB, an assembly at most 1 MB |
| 5. Register | The manifest maps make and model to a shell and lists the systems and their parts | `twines/src/components/vehicle-health/assets/manifest.ts` |

Run the generator from `twines/` with Blender 5.2.x on the command line (no add-on or MCP needed):

```bash
blender --background --factory-startup --python tools/blender/generate.py -- --target all --out tools/blender/out
npm run assets:optimize
npm run assets:check
```

`--target` is a preset id, `engine-bay`, `wheel-brake` or `all`. With the Blender MCP (or any live Blender session) the same generator runs from a Python snippet that imports `twines_gen.run`; the snippet, the text-editor route and the checklist for adding a preset are in [twines/tools/blender/README.md](twines/tools/blender/README.md). The raw exports are git-ignored; only the optimized GLB files are committed. No model file, decoder or font is fetched from another origin.

## Repository layout

| Path | Content |
|------|---------|
| `docs/business-briefs/` | Business brief for the idea |
| `docs/reports/` | Business validation report (market, competitors, financials, risks) |
| `docs/testing/` | Test traceability matrix and the manual test checklist |
| `openspec/` | Spec-driven development artifacts (proposal, specs, design, tasks) |
| `twines/src/domain/` | Pure rules: calendar math, part catalog, health status, maintenance schedule |
| `twines/src/application/` | Use cases, validation and ports (no framework imports) |
| `twines/src/infrastructure/` | Prisma repositories, sessions, password hashing, HTTP handlers |
| `twines/src/app/` and `twines/src/components/` | Next.js pages, API routes and React components |
| `twines/prisma/` | Schema, migrations and the seed |
| `twines/tools/blender/` | The Blender generator for the vehicle shells and assemblies, with the presets |
| `twines/public/models/` | The optimized GLB files the app serves, with their provenance record |
| `twines/scripts/assets/` | The asset optimizer and the asset contract check |
| `twines/tests/` | `unit/`, `integration/`, `component/` (Vitest) and `e2e/` (Playwright) |

## Status

The MVP scope in `openspec/changes/twines-mvp/proposal.md` is implemented: authentication with owner and technician roles, vehicle registry with per-part baselines, health and next-maintenance estimates, the 3D and 2D health views, and the technician flow.

The visual polish change (`openspec/changes/visual-polish-3d-brand/`) adds the TwinES logo and font, the light and dark themes, the eight vehicle shells with the engine-bay and wheel drill-down, and the accessibility pass over the viewer (a status region and `aria-busy` while the model loads, real named buttons for every hotspot, a polite announcement when a system opens, visible focus rings in both themes).
