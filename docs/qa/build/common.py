"""Facts shared by the Plan and the Informe (all fixed by the course brief or by the repository)."""
from __future__ import annotations

PROJECT = "TwinES — Gemelo digital del estado de mantenimiento vehicular (MVP)"
GROUP = "Grupo TwinES"
PROFESSOR = "Andrés Joseph Jiménez Leandro"
DELIVERY = "5 de diciembre de 2026"
COURSE = "Pruebas de Software (ISW-622)"

COORD = "Josué David Solís Gamboa"
DEV = "Bernal Santiago Vargas Solís"
MEMBERS = [
    (COORD, "Coordinador", "josolisga@est.utn.ac.cr", "6461-1261"),
    (DEV, "", "bevargasso@est.utn.ac.cr", "7151-6150"),
]
MEMBER_LINE = f"{COORD} (Coordinador); {DEV}"

SYSTEM_OBJECTIVE = (
    "TwinES da a cada vehículo un «gemelo digital»: el propietario registra un vehículo, ve el estado de sus ocho piezas principales "
    "(verde, amarillo, naranja y rojo) en un modelo 3D giratorio o en un diagrama 2D accesible y recibe el próximo mantenimiento recomendado. "
    "Los técnicos buscan un vehículo por placa y registran las piezas atendidas. El MVP es intencionalmente parcial: las predicciones con "
    "inteligencia artificial, las reparaciones guiadas y el catálogo de piezas son trabajo futuro, y los intervalos de mantenimiento son "
    "estimaciones genéricas, no datos del fabricante."
)

BUILD_BRANCH = "feat/visual-polish-3d-brand"
BUILD_COMMIT = "1682b68"

# Modules of the specifications (openspec/specs and openspec/changes/visual-polish-3d-brand/specs); counts from traceability.md
MODULES = [
    ("AUTH", "Autenticación y roles (registro, inicio y cierre de sesión, bloqueo, acceso por rol)", 15),
    ("VEH", "Registro de vehículos, líneas base, propiedad y flujo del técnico", 17),
    ("HLT", "Estado de salud de las ocho piezas (reglas, umbrales, estimador)", 10),
    ("MNT", "Calendario de mantenimiento y próximo mantenimiento recomendado", 8),
    ("VIEW", "Vista de salud del vehículo: resumen, lista, 3D, diagrama 2D y drill-down por sistema", 44),
    ("THEME", "Marca, temas claro y oscuro, tipografía y accesibilidad visual", 37),
    ("ASSET", "Activos 3D (carrocerías y ensambles GLB, manifiesto y contrato de activos)", 41),
]

PLAN_TITLE = "Plan de Pruebas"
REPORT_TITLE = "Informe de Pruebas"
PLAN_HEADER = "Plan de Pruebas — TwinES (ISW-622)"
REPORT_HEADER = "Informe de Pruebas — TwinES (ISW-622)"

# Planned calendar (ODD document, "Planned calendar"). days = calendar days of the window, people = people assigned.
CALENDAR = [
    ("2026-11-15 a 2026-11-16", 2, 1, "Planificación: revisión del enunciado, alcance y borrador del plan de pruebas", "Josué David", "Plan"),
    ("2026-11-17 a 2026-11-18", 2, 1, "Entorno y herramientas (Vitest, Testing Library, Playwright, base de datos SQLite de pruebas) y diseño de pruebas de alto nivel", "Bernal", "Plan"),
    ("2026-11-19", 1, 2, "Revisión estática de especificaciones y diseño (OpenSpec)", "Ambos", "Commit 471f29c"),
    ("2026-11-19 a 2026-11-21", 3, 1, "Ciclo 1: pruebas unitarias y de integración (dominio, aplicación, repositorios)", "Bernal", "Fechas de git"),
    ("2026-11-20 a 2026-11-24", 5, 2, "Ciclo 2: pruebas de componentes y funcionales E2E (autenticación, vehículos, técnico, vista de salud, seguridad de la API)", "Bernal / Josué David", "Fechas de git"),
    ("2026-11-23 a 2026-11-28", 6, 2, "Ciclo 3: vista 3D, temas y activos; congelamiento de funcionalidades el 2026-11-28", "Ambos", "Fechas de git"),
    ("2026-11-29 a 2026-12-02", 4, 1, "Ciclo 4: pruebas exploratorias, de usabilidad y revisión de seguridad", "Josué David", "Ventana planificada"),
    ("2026-12-03 a 2026-12-04", 2, 2, "Regresión final, cierre e informe", "Ambos", "Corrida del 2026-12-04"),
]
